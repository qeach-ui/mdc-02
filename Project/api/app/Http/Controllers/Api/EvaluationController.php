<?php

// 01.09 контроллер оценивания: выдача критериев и сводки для заявок, внесение баллов судьями и расчет итога после завершения обязательных оценок

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationScore;
use App\Models\Event;
use App\Models\JuryAssignment;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class EvaluationController extends Controller
{
    // 01.09 фиксированная шкала нормализации: веса критериев одной области в сумме дают 100
    private const NORMALIZATION_SCALE = 100.0;
    private const WEIGHT_EPSILON = 0.001;

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    // 01.09 проверка доступа члена жюри к заявке по активным назначениям
    private function juryHasAccessToApplication(User $user, Application $application): bool
    {
        if ($user->role !== 'jury') {
            return false;
        }

        if ($application->event?->status === 'Черновик') {
            return false;
        }

        if (! $application->versions()->exists()) {
            return false;
        }

        return JuryAssignment::where('event_id', $application->event_id)
            ->where('user_id', $user->id)
            ->where(function ($query) use ($application): void {
                $query
                    ->where(function ($subQuery) use ($application): void {
                        $subQuery
                            ->where('target_type', 'nomination')
                            ->where('target_id', $application->nomination_id);
                    })
                    ->orWhere(function ($subQuery) use ($application): void {
                        $subQuery
                            ->where('target_type', 'application')
                            ->where('target_id', $application->id);
                    });

                if ($application->current_stage_id) {
                    $query->orWhere(function ($subQuery) use ($application): void {
                        $subQuery
                            ->where('target_type', 'stage')
                            ->where('target_id', $application->current_stage_id);
                    });
                }
            })
            ->exists();
    }

    // 01.09 критерии заявки: сначала критерии текущего этапа, иначе критерии номинации
    private function resolveApplicationCriteria(
        Application $application,
        Collection $criteriaByTarget,
    ): array {
        if ($application->current_stage_id) {
            $stageKey = 'stage:' . $application->current_stage_id;
            $stageCriteria = $criteriaByTarget->get($stageKey);

            if ($stageCriteria && $stageCriteria->isNotEmpty()) {
                return [
                    'target_type' => 'stage',
                    'target_id' => (int) $application->current_stage_id,
                    'criteria' => $stageCriteria->values(),
                ];
            }
        }

        $nominationKey = 'nomination:' . $application->nomination_id;
        $nominationCriteria = $criteriaByTarget->get($nominationKey);

        if ($nominationCriteria && $nominationCriteria->isNotEmpty()) {
            return [
                'target_type' => 'nomination',
                'target_id' => (int) $application->nomination_id,
                'criteria' => $nominationCriteria->values(),
            ];
        }

        return [
            'target_type' => null,
            'target_id' => null,
            'criteria' => collect(),
        ];
    }

    private function loadCriteriaByTarget(int $eventId): Collection
    {
        return EvaluationCriterion::where('event_id', $eventId)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->groupBy(fn (EvaluationCriterion $criterion): string => $criterion->target_type . ':' . $criterion->target_id);
    }

    // 01.09 список судей, назначенных на заявку через номинацию, текущий этап или саму заявку
    private function getAssignedJurors(Application $application, Collection $assignments): Collection
    {
        $jurors = [];

        foreach ($assignments as $assignment) {
            $matches = ($assignment->target_type === 'nomination'
                    && (int) $assignment->target_id === (int) $application->nomination_id)
                || ($assignment->target_type === 'stage'
                    && $application->current_stage_id
                    && (int) $assignment->target_id === (int) $application->current_stage_id)
                || ($assignment->target_type === 'application'
                    && (int) $assignment->target_id === (int) $application->id);

            if (! $matches || ! $assignment->user) {
                continue;
            }

            $jurors[$assignment->user->id] = [
                'id' => $assignment->user->id,
                'name' => $assignment->user->name,
                'email' => $assignment->user->email,
            ];
        }

        ksort($jurors);

        return collect($jurors)->values();
    }

    // 01.09 сборка сводки по заявке: критерии, обязательные оценки, итог по весам и детализация по ролям
    private function buildSummary(
        Application $application,
        Collection $criteriaByTarget,
        Collection $eventAssignments,
        Collection $scoresForApplication,
        bool $includeJurors,
        ?int $viewerJuryId = null,
    ): array {
        $resolved = $this->resolveApplicationCriteria($application, $criteriaByTarget);
        $criteria = $resolved['criteria'];
        $criteriaIds = $criteria->pluck('id')->map(fn ($id): int => (int) $id)->all();
        $weightSum = round((float) $criteria->sum('weight'), 2);
        $rubricValid = $criteria->isNotEmpty()
            && abs($weightSum - self::NORMALIZATION_SCALE) <= self::WEIGHT_EPSILON;

        $jurors = $this->getAssignedJurors($application, $eventAssignments);
        $jurorIds = $jurors->pluck('id')->map(fn ($id): int => (int) $id)->all();

        $validScores = $scoresForApplication
            ->filter(fn (EvaluationScore $score): bool => in_array((int) $score->criterion_id, $criteriaIds, true)
                && in_array((int) $score->jury_user_id, $jurorIds, true))
            ->keyBy(fn (EvaluationScore $score): string => $score->criterion_id . ':' . $score->jury_user_id);

        $requiredScores = count($criteriaIds) * count($jurorIds);
        $submittedScores = $validScores->count();
        $isComplete = $rubricValid
            && count($jurorIds) > 0
            && $submittedScores === $requiredScores;

        $jurorTotals = [];

        foreach ($jurors as $juror) {
            $hasAllScores = true;
            $total = 0.0;

            foreach ($criteria as $criterion) {
                $scoreRow = $validScores->get($criterion->id . ':' . $juror['id']);
                $maxScore = (float) $criterion->max_score;

                if (! $scoreRow || $maxScore <= 0) {
                    $hasAllScores = false;
                    continue;
                }

                $total += ((float) $scoreRow->score / $maxScore) * (float) $criterion->weight;
            }

            $jurorTotals[$juror['id']] = $hasAllScores ? round($total, 2) : null;
        }

        $finalScore = null;

        if ($isComplete) {
            $totalSum = 0.0;
            foreach ($jurorTotals as $jurorTotal) {
                $totalSum += (float) $jurorTotal;
            }
            $finalScore = round($totalSum / count($jurorTotals), 2);
        }

        $summary = [
            'application_id' => $application->id,
            'application_status' => $application->status,
            'nomination_id' => $application->nomination_id,
            'nomination_title' => $application->nomination?->title ?? 'Номинация',
            'user_name' => $application->user?->name ?? 'Участник',
            'user_email' => $application->user?->email ?? '',
            'current_stage_id' => $application->current_stage_id,
            'current_stage_title' => $application->currentStage?->title,
            'target_type' => $resolved['target_type'],
            'target_id' => $resolved['target_id'],
            'criteria' => $criteria->map(fn (EvaluationCriterion $criterion): array => $criterion->toArray())->values()->all(),
            'weight_sum' => $weightSum,
            'assigned_jurors_count' => $jurors->count(),
            'required_scores' => $requiredScores,
            'submitted_scores' => $submittedScores,
            'is_complete' => $isComplete,
            'final_score' => $finalScore,
        ];

        if ($includeJurors) {
            $summary['jurors'] = $jurors->map(function (array $juror) use ($criteria, $validScores, $jurorTotals): array {
                $scores = $criteria->map(function (EvaluationCriterion $criterion) use ($juror, $validScores): array {
                    $scoreRow = $validScores->get($criterion->id . ':' . $juror['id']);

                    return [
                        'criterion_id' => $criterion->id,
                        'score' => $scoreRow ? (float) $scoreRow->score : null,
                        'comment' => $scoreRow?->comment,
                    ];
                })->values()->all();

                return [
                    'user_id' => $juror['id'],
                    'user_name' => $juror['name'],
                    'user_email' => $juror['email'],
                    'scores' => $scores,
                    'total' => $jurorTotals[$juror['id']] ?? null,
                ];
            })->values()->all();
        } else {
            $summary['my_scores'] = $criteria->map(function (EvaluationCriterion $criterion) use ($validScores, $viewerJuryId): array {
                $scoreRow = $viewerJuryId
                    ? $validScores->get($criterion->id . ':' . $viewerJuryId)
                    : null;

                return [
                    'criterion_id' => $criterion->id,
                    'score' => $scoreRow ? (float) $scoreRow->score : null,
                    'comment' => $scoreRow?->comment,
                ];
            })->values()->all();
        }

        return $summary;
    }

    // 01.09 список сводок по заявкам мероприятия: организатор видит все оценки, судья только свои баллы и доступные заявки
    public function index(Request $request, Event $event): JsonResponse
    {
        $user = $request->user();
        $canManage = $this->canManage($user);

        if (! $canManage && $user->role !== 'jury') {
            return response()->json([
                'message' => 'Раздел оценивания доступен организаторам и членам жюри.',
            ], 403);
        }

        if (! $canManage && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра оценивания черновика мероприятия.',
            ], 403);
        }

        $query = Application::query()
            ->where('event_id', $event->id)
            ->with(['nomination', 'user', 'currentStage'])
            ->whereHas('versions')
            ->orderByDesc('updated_at')
            ->orderByDesc('id');

        if (! $canManage) {
            $assignments = JuryAssignment::where('event_id', $event->id)
                ->where('user_id', $user->id)
                ->get();

            if ($assignments->isEmpty()) {
                return response()->json([
                    'data' => [],
                    'normalization_scale' => self::NORMALIZATION_SCALE,
                    'weight_total' => self::NORMALIZATION_SCALE,
                ]);
            }

            $query->where(function ($subQuery) use ($assignments): void {
                foreach ($assignments as $assignment) {
                    if ($assignment->target_type === 'nomination') {
                        $subQuery->orWhere('nomination_id', $assignment->target_id);
                    } elseif ($assignment->target_type === 'stage') {
                        $subQuery->orWhere('current_stage_id', $assignment->target_id);
                    } elseif ($assignment->target_type === 'application') {
                        $subQuery->orWhere('id', $assignment->target_id);
                    }
                }
            });
        }

        $applications = $query->get();
        $criteriaByTarget = $this->loadCriteriaByTarget($event->id);
        $criterionIds = $criteriaByTarget->flatten(1)->pluck('id')->all();
        $applicationIds = $applications->pluck('id')->all();

        $scoresByApplication = ($criterionIds === [] || $applicationIds === [])
            ? collect()
            : EvaluationScore::whereIn('application_id', $applicationIds)
                ->whereIn('criterion_id', $criterionIds)
                ->get()
                ->groupBy('application_id');

        $eventAssignments = JuryAssignment::where('event_id', $event->id)
            ->with('user')
            ->get();

        $summaries = $applications->map(function (Application $application) use (
            $criteriaByTarget,
            $eventAssignments,
            $scoresByApplication,
            $canManage,
            $user,
        ): array {
            return $this->buildSummary(
                $application,
                $criteriaByTarget,
                $eventAssignments,
                $scoresByApplication->get($application->id, collect()),
                $canManage,
                $canManage ? null : $user->id,
            );
        })->values()->all();

        return response()->json([
            'data' => $summaries,
            'normalization_scale' => self::NORMALIZATION_SCALE,
            'weight_total' => self::NORMALIZATION_SCALE,
        ]);
    }

    // 01.09 внесение баллов и комментариев судьей только по назначенным заявкам и критериям ее шкалы
    public function saveScores(Request $request, Application $application): JsonResponse
    {
        $user = $request->user();

        if ($user->role !== 'jury') {
            return response()->json([
                'message' => 'Выставлять оценки могут только члены жюри.',
            ], 403);
        }

        if (! $this->juryHasAccessToApplication($user, $application)) {
            return response()->json([
                'message' => 'Нет доступа к оцениванию этой заявки.',
            ], 403);
        }

        $validated = $request->validate([
            'scores' => ['required', 'array', 'min:1'],
            'scores.*.criterion_id' => ['required', 'integer'],
            'scores.*.score' => ['required', 'numeric', 'min:0'],
            'scores.*.comment' => ['nullable', 'string', 'max:2000'],
        ]);

        $criteriaByTarget = $this->loadCriteriaByTarget($application->event_id);
        $resolved = $this->resolveApplicationCriteria($application, $criteriaByTarget);
        $criteria = $resolved['criteria'];

        if ($criteria->isEmpty()) {
            return response()->json([
                'message' => 'Для заявки не настроены критерии оценивания.',
            ], 422);
        }

        $weightSum = round((float) $criteria->sum('weight'), 2);

        if (abs($weightSum - self::NORMALIZATION_SCALE) > self::WEIGHT_EPSILON) {
            return response()->json([
                'message' => "Сумма весов критериев должна быть равна 100, сейчас {$weightSum}. Оценивание недоступно до настройки критериев.",
            ], 422);
        }

        $criteriaById = $criteria->keyBy('id');
        $preparedScores = [];
        $seenCriterionIds = [];

        foreach ($validated['scores'] as $entry) {
            $criterionId = (int) $entry['criterion_id'];

            if (isset($seenCriterionIds[$criterionId])) {
                return response()->json([
                    'message' => 'Критерий указан в запросе несколько раз.',
                ], 422);
            }
            $seenCriterionIds[$criterionId] = true;

            /** @var EvaluationCriterion|null $criterion */
            $criterion = $criteriaById->get($criterionId);

            if (! $criterion) {
                return response()->json([
                    'message' => 'Критерий не относится к оценочной шкале этой заявки.',
                ], 422);
            }

            $rawScore = (float) $entry['score'];
            $maxScore = (float) $criterion->max_score;

            if ($rawScore > $maxScore + 0.0001) {
                return response()->json([
                    'message' => "Балл по критерию «{$criterion->title}» не может превышать максимальный балл {$maxScore}.",
                ], 422);
            }

            $commentText = trim((string) ($entry['comment'] ?? ''));

            $preparedScores[] = [
                'criterion_id' => $criterionId,
                'score' => round($rawScore, 2),
                'comment' => $commentText === '' ? null : $commentText,
            ];
        }

        DB::transaction(function () use ($application, $user, $preparedScores): void {
            foreach ($preparedScores as $prepared) {
                EvaluationScore::updateOrCreate(
                    [
                        'application_id' => $application->id,
                        'criterion_id' => $prepared['criterion_id'],
                        'jury_user_id' => $user->id,
                    ],
                    [
                        'score' => $prepared['score'],
                        'comment' => $prepared['comment'],
                    ],
                );
            }
        });

        $application->load(['nomination', 'user', 'currentStage']);
        $eventAssignments = JuryAssignment::where('event_id', $application->event_id)
            ->with('user')
            ->get();
        $scoresForApplication = EvaluationScore::where('application_id', $application->id)->get();

        return response()->json([
            'data' => $this->buildSummary(
                $application,
                $criteriaByTarget,
                $eventAssignments,
                $scoresForApplication,
                false,
                $user->id,
            ),
        ]);
    }
}
