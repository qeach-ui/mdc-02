<?php

// 01.09 контроллер критериев оценивания: настройка критериев номинации или этапа, проверка суммы весов 100 и блокировка изменений после начала оценивания

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\EvaluationCriterion;
use App\Models\EvaluationScore;
use App\Models\Event;
use App\Models\Nomination;
use App\Models\SelectionStage;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EvaluationCriteriaController extends Controller
{
    // 01.09 фиксированная шкала нормализации: сумма весов критериев одной области равна 100
    private const NORMALIZATION_SCALE = 100.0;
    private const WEIGHT_EPSILON = 0.001;

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    // 01.09 проверяем что номинация или этап относятся к выбранному мероприятию
    private function targetBelongsToEvent(Event $event, string $targetType, int $targetId): bool
    {
        if ($targetType === 'nomination') {
            return Nomination::where('event_id', $event->id)->where('id', $targetId)->exists();
        }

        return SelectionStage::where('event_id', $event->id)->where('id', $targetId)->exists();
    }

    // 01.09 сумма весов критериев области без учета изменяемого критерия
    private function getWeightSum(
        Event $event,
        string $targetType,
        int $targetId,
        ?int $ignoreCriterionId = null,
    ): float {
        return (float) EvaluationCriterion::where('event_id', $event->id)
            ->where('target_type', $targetType)
            ->where('target_id', $targetId)
            ->when(
                $ignoreCriterionId,
                fn ($query) => $query->where('id', '!=', $ignoreCriterionId),
            )
            ->sum('weight');
    }

    // 01.09 оценивание по области уже началось если есть хотя бы один выставленный балл
    private function rubricLocked(Event $event, string $targetType, int $targetId): bool
    {
        $criterionIds = EvaluationCriterion::where('event_id', $event->id)
            ->where('target_type', $targetType)
            ->where('target_id', $targetId)
            ->pluck('id');

        if ($criterionIds->isEmpty()) {
            return false;
        }

        return EvaluationScore::whereIn('criterion_id', $criterionIds)->exists();
    }

    // 01.09 список критериев мероприятия с признаком блокировки области после начала оценивания
    public function index(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра критериев оценивания.',
            ], 403);
        }

        $criteria = EvaluationCriterion::where('event_id', $event->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $criterionIds = $criteria->pluck('id');
        $scoredCriterionIds = $criterionIds->isEmpty()
            ? []
            : EvaluationScore::whereIn('criterion_id', $criterionIds)
                ->pluck('criterion_id')
                ->unique()
                ->all();

        $lockedRubrics = [];

        foreach ($criteria as $criterion) {
            if (in_array($criterion->id, $scoredCriterionIds, true)) {
                $lockedRubrics[$criterion->target_type . ':' . $criterion->target_id] = true;
            }
        }

        $data = $criteria->map(function (EvaluationCriterion $criterion) use ($lockedRubrics): array {
            $rubricKey = $criterion->target_type . ':' . $criterion->target_id;

            return array_merge($criterion->toArray(), [
                'locked' => isset($lockedRubrics[$rubricKey]),
            ]);
        });

        return response()->json([
            'data' => $data,
            'normalization_scale' => self::NORMALIZATION_SCALE,
            'weight_total' => self::NORMALIZATION_SCALE,
        ]);
    }

    // 01.09 создание критерия для номинации или этапа с проверкой свободного веса до 100
    public function store(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для создания критерия оценивания.',
            ], 403);
        }

        $validated = $request->validate([
            'target_type' => ['required', 'in:nomination,stage'],
            'target_id' => ['required', 'integer'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'max_score' => ['required', 'numeric', 'min:0.01', 'max:10000'],
            'weight' => ['required', 'numeric', 'min:0.01', 'max:100'],
        ]);

        $targetType = $validated['target_type'];
        $targetId = (int) $validated['target_id'];

        if (! $this->targetBelongsToEvent($event, $targetType, $targetId)) {
            return response()->json([
                'message' => 'Выбранная область оценивания не относится к этому мероприятию.',
            ], 422);
        }

        if ($this->rubricLocked($event, $targetType, $targetId)) {
            return response()->json([
                'message' => 'Оценивание по этим критериям уже началось, менять состав критериев и их веса нельзя.',
            ], 422);
        }

        $weight = round((float) $validated['weight'], 2);
        $usedWeight = round($this->getWeightSum($event, $targetType, $targetId), 2);
        $newWeightSum = round($usedWeight + $weight, 2);

        if ($newWeightSum > self::NORMALIZATION_SCALE + self::WEIGHT_EPSILON) {
            $availableWeight = max(0, round(self::NORMALIZATION_SCALE - $usedWeight, 2));

            return response()->json([
                'message' => "Сумма весов критериев не может превышать 100. Уже занято {$usedWeight}, свободно {$availableWeight}.",
            ], 422);
        }

        $nextOrder = ((int) EvaluationCriterion::where('event_id', $event->id)
            ->where('target_type', $targetType)
            ->where('target_id', $targetId)
            ->max('sort_order')) + 1;

        $criterion = EvaluationCriterion::create([
            'event_id' => $event->id,
            'target_type' => $targetType,
            'target_id' => $targetId,
            'title' => $validated['title'],
            'description' => $validated['description'],
            'max_score' => round((float) $validated['max_score'], 2),
            'weight' => $weight,
            'sort_order' => $nextOrder,
        ]);

        return response()->json([
            'data' => array_merge($criterion->toArray(), [
                'locked' => false,
            ]),
        ], 201);
    }

    // 01.09 изменение критерия: после первого балла максимум и вес менять запрещено
    public function update(Request $request, EvaluationCriterion $evaluationCriterion): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для изменения критерия оценивания.',
            ], 403);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'max_score' => ['required', 'numeric', 'min:0.01', 'max:10000'],
            'weight' => ['required', 'numeric', 'min:0.01', 'max:100'],
        ]);

        $event = $evaluationCriterion->event;
        $locked = $this->rubricLocked(
            $event,
            $evaluationCriterion->target_type,
            (int) $evaluationCriterion->target_id,
        );

        $newMaxScore = round((float) $validated['max_score'], 2);
        $newWeight = round((float) $validated['weight'], 2);
        $maxScoreChanged = abs($newMaxScore - (float) $evaluationCriterion->max_score) > 0.0001;
        $weightChanged = abs($newWeight - (float) $evaluationCriterion->weight) > 0.0001;

        if ($locked && ($maxScoreChanged || $weightChanged)) {
            return response()->json([
                'message' => 'Нельзя менять максимальный балл или вес критерия после начала оценивания.',
            ], 422);
        }

        if (! $locked) {
            $otherWeight = round($this->getWeightSum(
                $event,
                $evaluationCriterion->target_type,
                (int) $evaluationCriterion->target_id,
                $evaluationCriterion->id,
            ), 2);
            $newWeightSum = round($otherWeight + $newWeight, 2);

            if ($newWeightSum > self::NORMALIZATION_SCALE + self::WEIGHT_EPSILON) {
                $availableWeight = max(0, round(self::NORMALIZATION_SCALE - $otherWeight, 2));

                return response()->json([
                    'message' => "Сумма весов критериев не может превышать 100. Свободно {$availableWeight}.",
                ], 422);
            }
        }

        $evaluationCriterion->update([
            'title' => $validated['title'],
            'description' => $validated['description'],
            'max_score' => $newMaxScore,
            'weight' => $newWeight,
        ]);

        return response()->json([
            'data' => array_merge($evaluationCriterion->toArray(), [
                'locked' => $locked,
            ]),
        ]);
    }

    // 01.09 удаление критерия до начала оценивания
    public function destroy(Request $request, EvaluationCriterion $evaluationCriterion): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для удаления критерия оценивания.',
            ], 403);
        }

        if ($this->rubricLocked(
            $evaluationCriterion->event,
            $evaluationCriterion->target_type,
            (int) $evaluationCriterion->target_id,
        )) {
            return response()->json([
                'message' => 'Нельзя удалять критерий после начала оценивания.',
            ], 422);
        }

        $evaluationCriterion->delete();

        return response()->json([
            'message' => 'Критерий удален.',
        ]);
    }
}
