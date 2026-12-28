<?php

// 01.06 контроллер заявок участников: черновики, отправка с проверкой обязательных полей, загрузка файлов, история версий и смена статуса организатором
// 01.07 добавлены переходы заявок по этапам отбора, проверка разрешенных переходов и история переходов с ответственным
// 01.08 доступ к заявкам и файлам для членов жюри определяется только активными назначениями на номинацию, этап или заявку

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationVersion;
use App\Models\Event;
use App\Models\FormField;
use App\Models\JuryAssignment;
use App\Models\Nomination;
use App\Models\SelectionStage;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ApplicationController extends Controller
{
    // 01.06 статусы заявки: черновик и исправление доступны участнику остальные меняет организатор
    private const STATUS_DRAFT = 'Черновик';
    private const STATUS_REVIEW = 'На проверке';
    private const STATUS_REVISION = 'На исправлении';
    private const STATUS_ACCEPTED = 'Принята';
    private const STATUS_REJECTED = 'Отклонена';

    private const ORGANIZER_STATUSES = [
        self::STATUS_REVIEW,
        self::STATUS_REVISION,
        self::STATUS_ACCEPTED,
        self::STATUS_REJECTED,
    ];

    // 01.07 финальные статусы после которых переходы заявки недоступны
    private const TERMINAL_STATUSES = [
        self::STATUS_ACCEPTED,
        self::STATUS_REJECTED,
    ];

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    private function isParticipant(User $user): bool
    {
        return $user->role === 'participant';
    }

    // 01.08 проверяем доступ члена жюри к конкретной поданной заявке по его активным назначениям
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

    // 01.06 подгружаем связи заявки чтобы фронтенд сразу видел участника, номинацию и все версии
    // 01.07 дополнительно отдаем текущий этап и историю переходов с ответственным пользователем
    private function loadApplication(Application $application): Application
    {
        return $application->load([
            'nomination',
            'user',
            'versions',
            'currentStage',
            'transitions.user',
        ]);
    }

    // 01.06 поиск номинации строго внутри выбранного мероприятия
    private function findNomination(Event $event, int $nominationId): ?Nomination
    {
        return Nomination::where('event_id', $event->id)->find($nominationId);
    }

    // 01.06 проверяем можно ли участнику редактировать существующую заявку
    private function canEditApplication(Application $application): bool
    {
        return ! $application->exists
            || in_array($application->status, [self::STATUS_DRAFT, self::STATUS_REVISION], true);
    }

    // 01.07 записываем переход заявки в историю с датой, этапами, статусами и ответственным
    private function recordTransition(
        Application $application,
        string $fromStatus,
        string $toStatus,
        string $action,
        User $user,
        ?SelectionStage $fromStage = null,
        ?SelectionStage $toStage = null,
    ): void {
        $application->transitions()->create([
            'from_stage_id' => $fromStage?->id,
            'to_stage_id' => $toStage?->id,
            'from_stage_title' => $fromStage?->title,
            'to_stage_title' => $toStage?->title,
            'from_status' => $fromStatus,
            'to_status' => $toStatus,
            'action' => $action,
            'user_id' => $user->id,
        ]);
    }

    // 01.06 приводим ответы к единому виду: сохраняем только поля формы номинации и проверяем файлы из хранилища
    private function normalizeAnswers(Nomination $nomination, Event $event, array $rawAnswers): array
    {
        $prepared = [];

        foreach ($nomination->formFields()->get() as $field) {
            $fieldId = (string) $field->id;
            $value = $rawAnswers[$fieldId] ?? null;

            if ($field->type === 'consent') {
                $prepared[$fieldId] = in_array($value, [true, 1, '1', 'true', 'on'], true);
                continue;
            }

            if ($field->type === 'file') {
                if ($value === null || $value === '') {
                    continue;
                }

                if (! is_array($value) || empty($value['path']) || ! is_string($value['path'])) {
                    throw ValidationException::withMessages([
                        $fieldId => "Файл для поля «{$field->label}» загружен некорректно, попробуйте еще раз.",
                    ]);
                }

                $path = $value['path'];
                $expectedPrefix = "applications/{$event->id}/{$nomination->id}/";

                if (
                    str_contains($path, '..')
                    || ! str_starts_with($path, $expectedPrefix)
                    || ! Storage::disk('local')->exists($path)
                ) {
                    throw ValidationException::withMessages([
                        $fieldId => "Файл для поля «{$field->label}» не найден, загрузите его заново.",
                    ]);
                }

                $prepared[$fieldId] = [
                    'name' => is_string($value['name'] ?? null) ? $value['name'] : basename($path),
                    'path' => $path,
                    'size' => (int) ($value['size'] ?? 0),
                ];
                continue;
            }

            if ($field->type === 'select') {
                if (is_string($value) || is_numeric($value)) {
                    $text = trim((string) $value);
                    if ($text !== '') {
                        $options = $field->options ?? [];
                        if (! empty($options) && ! in_array($text, $options, true)) {
                            throw ValidationException::withMessages([
                                $fieldId => "Для поля «{$field->label}» выбран недопустимый вариант.",
                            ]);
                        }
                        $prepared[$fieldId] = $text;
                    }
                }
                continue;
            }

            if (is_string($value) || is_numeric($value)) {
                $text = trim((string) $value);
                if ($text !== '') {
                    $prepared[$fieldId] = $text;
                }
            }
        }

        return $prepared;
    }

    // 01.06 проверка обязательных полей перед отправкой заявки
    private function findMissingRequiredFields(Nomination $nomination, array $answers): array
    {
        $missing = [];

        foreach ($nomination->formFields()->get() as $field) {
            if (! $field->is_required) {
                continue;
            }

            $value = $answers[(string) $field->id] ?? null;
            $isMissing = $field->type === 'consent'
                ? $value !== true
                : ($field->type === 'file'
                    ? ! is_array($value) || empty($value['path'])
                    : ! is_string($value) || trim($value) === '');

            if ($isMissing) {
                $missing[] = $field->label;
            }
        }

        return $missing;
    }

    // 01.06 список заявок: организатор видит все поданные заявки мероприятия, участник только свои (включая черновики)
    // 01.08 член жюри видит только поданные заявки, попадающие под его активные назначения
    public function index(Request $request, Event $event): JsonResponse
    {
        $user = $request->user();

        if (
            ! $this->canManage($user)
            && ! $this->isParticipant($user)
            && $user->role !== 'jury'
        ) {
            return response()->json([
                'message' => 'Раздел заявок доступен участникам, членам жюри и организаторам.',
            ], 403);
        }

        if (! $this->canManage($user) && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра заявок черновика мероприятия.',
            ], 403);
        }

        $query = Application::query()
            ->where('event_id', $event->id)
            ->with([
                'nomination',
                'user',
                'versions',
                'currentStage',
                'transitions.user',
            ])
            ->orderByDesc('updated_at')
            ->orderByDesc('id');

        if ($this->canManage($user)) {
            // 01.06 организатор видит только отправленные заявки, черновики участников ему не показываем
            $query->whereHas('versions');
        } elseif ($this->isParticipant($user)) {
            $query->where('user_id', $user->id);
        } else {
            $assignments = JuryAssignment::where('event_id', $event->id)
                ->where('user_id', $user->id)
                ->get();

            if ($assignments->isEmpty()) {
                return response()->json([
                    'data' => [],
                ]);
            }

            $query->whereHas('versions');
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

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    // 01.08 открытие одной заявки с проверкой прав владельца, организатора или назначенного члена жюри
    public function show(Request $request, Application $application): JsonResponse
    {
        $user = $request->user();

        $hasAccess = $this->canManage($user)
            || ($this->isParticipant($user) && $application->user_id === $user->id)
            || $this->juryHasAccessToApplication($user, $application);

        if (! $hasAccess) {
            return response()->json([
                'message' => 'Нет доступа к этой заявке.',
            ], 403);
        }

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.06 сохранение черновика без проверки обязательных полей
    public function saveDraft(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $this->isParticipant($user)) {
            return response()->json([
                'message' => 'Сохранять черновик заявки могут только участники.',
            ], 403);
        }

        $validated = $request->validate([
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'nomination_id' => ['required', 'integer', 'exists:nominations,id'],
            'answers' => ['nullable', 'array'],
        ]);

        $event = Event::findOrFail($validated['event_id']);
        $nomination = $this->findNomination($event, (int) $validated['nomination_id']);

        if (! $nomination) {
            return response()->json([
                'message' => 'Номинация не относится к выбранному мероприятию.',
            ], 422);
        }

        if ($event->status !== 'Приём заявок') {
            return response()->json([
                'message' => 'Прием заявок по этому мероприятию сейчас закрыт.',
            ], 422);
        }

        $application = Application::firstOrNew([
            'event_id' => $event->id,
            'nomination_id' => $nomination->id,
            'user_id' => $user->id,
        ]);

        if (! $this->canEditApplication($application)) {
            return response()->json([
                'message' => 'Редактировать можно только черновик или заявку, возвращенную на исправление.',
            ], 422);
        }

        $answers = $this->normalizeAnswers($nomination, $event, $validated['answers'] ?? []);

        if (! $application->exists) {
            $application->status = self::STATUS_DRAFT;
        }

        $application->draft_answers = $answers;
        $application->save();

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.06 отправка заявки: проверяем обязательные поля и сохраняем новую версию не затирая предыдущие
    // 01.07 при отправке заявка попадает на первый этап отбора и получает разрешенный статус этапа, переход пишется в историю
    public function submit(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $this->isParticipant($user)) {
            return response()->json([
                'message' => 'Отправлять заявки могут только участники.',
            ], 403);
        }

        $validated = $request->validate([
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'nomination_id' => ['required', 'integer', 'exists:nominations,id'],
            'answers' => ['nullable', 'array'],
        ]);

        $event = Event::findOrFail($validated['event_id']);
        $nomination = $this->findNomination($event, (int) $validated['nomination_id']);

        if (! $nomination) {
            return response()->json([
                'message' => 'Номинация не относится к выбранному мероприятию.',
            ], 422);
        }

        if ($event->status !== 'Приём заявок') {
            return response()->json([
                'message' => 'Прием заявок по этому мероприятию сейчас закрыт.',
            ], 422);
        }

        $application = Application::firstOrNew([
            'event_id' => $event->id,
            'nomination_id' => $nomination->id,
            'user_id' => $user->id,
        ]);

        if (! $this->canEditApplication($application)) {
            return response()->json([
                'message' => 'Заявка уже отправлена. Дождитесь решения организатора или возврата на исправление.',
            ], 422);
        }

        $answers = $this->normalizeAnswers($nomination, $event, $validated['answers'] ?? []);
        $missing = $this->findMissingRequiredFields($nomination, $answers);

        if (! empty($missing)) {
            return response()->json([
                'message' => 'Не заполнены обязательные поля: ' . implode(', ', $missing) . '.',
                'missing_fields' => $missing,
            ], 422);
        }

        $stages = SelectionStage::where('event_id', $event->id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        $fromStage = $application->current_stage_id
            ? $stages->firstWhere('id', $application->current_stage_id)
            : null;
        $currentStage = $fromStage ?? $stages->first();

        if (
            $currentStage
            && ! in_array(self::STATUS_REVIEW, $currentStage->allowed_statuses ?? [], true)
        ) {
            return response()->json([
                'message' => "На этапе «{$currentStage->title}» статус «На проверке» не разрешен.",
            ], 422);
        }

        $oldStatus = $application->exists ? $application->status : self::STATUS_DRAFT;

        DB::transaction(function () use (
            $application,
            $answers,
            $currentStage,
            $fromStage,
            $oldStatus,
            $user,
        ): void {
            if (! $application->exists) {
                $application->status = self::STATUS_DRAFT;
            }

            $application->draft_answers = $answers;

            if ($currentStage) {
                $application->current_stage_id = $currentStage->id;
            }

            $application->save();

            $nextVersion = ((int) $application->versions()->max('version_number')) + 1;

            $application->versions()->create([
                'version_number' => $nextVersion,
                'answers' => $answers,
            ]);

            $application->status = self::STATUS_REVIEW;
            $application->save();

            $this->recordTransition(
                $application,
                $oldStatus,
                self::STATUS_REVIEW,
                $oldStatus === self::STATUS_REVISION ? 'resubmitted' : 'submitted',
                $user,
                $fromStage,
                $currentStage,
            );
        });

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.07 переход заявки организатором по этапам: следующий этап, возврат на исправление или отклонение
    public function transition(Request $request, Application $application): JsonResponse
    {
        $user = $request->user();

        if (! $this->canManage($user)) {
            return response()->json([
                'message' => 'Недостаточно прав для перевода заявки по этапам.',
            ], 403);
        }

        $validated = $request->validate([
            'action' => ['required', 'in:next_stage,revision,reject'],
            'stage_id' => ['nullable', 'integer'],
            'status' => ['nullable', 'string', 'max:30'],
        ]);

        if (! $application->versions()->exists()) {
            return response()->json([
                'message' => 'Нельзя перевести черновик, который еще не отправлен.',
            ], 422);
        }

        $stages = SelectionStage::where('event_id', $application->event_id)
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get();

        if ($stages->isEmpty()) {
            return response()->json([
                'message' => 'Для мероприятия не настроены этапы отбора.',
            ], 422);
        }

        if (in_array($application->status, self::TERMINAL_STATUSES, true)) {
            return response()->json([
                'message' => 'Заявка уже завершена, переходы по этапам недоступны.',
            ], 422);
        }

        $currentStage = $application->current_stage_id
            ? $stages->firstWhere('id', $application->current_stage_id)
            : null;
        $currentStage = $currentStage ?? $stages->first();

        $action = $validated['action'];
        $oldStatus = $application->status;

        if ($action === 'next_stage') {
            if ($application->status === self::STATUS_REVISION) {
                return response()->json([
                    'message' => 'Заявка ожидает исправления от участника и пока не может быть переведена дальше.',
                ], 422);
            }

            $currentIndex = $stages->search(
                fn (SelectionStage $stage): bool => $stage->id === $currentStage->id,
            );
            $nextStage = $currentIndex === false ? null : $stages->get($currentIndex + 1);

            if (! $nextStage) {
                return response()->json([
                    'message' => 'Заявка уже находится на последнем этапе отбора.',
                ], 422);
            }

            $targetStageId = isset($validated['stage_id']) ? (int) $validated['stage_id'] : 0;
            $targetStage = $stages->firstWhere('id', $targetStageId);

            if (! $targetStage) {
                return response()->json([
                    'message' => 'Выбранный этап не относится к мероприятию заявки.',
                ], 422);
            }

            if ($targetStage->id !== $nextStage->id) {
                if ($targetStage->sort_order > $nextStage->sort_order) {
                    return response()->json([
                        'message' => "Нельзя пропустить обязательный этап «{$nextStage->title}». Переход возможен только на следующий этап.",
                    ], 422);
                }

                return response()->json([
                    'message' => 'Переход возможен только на следующий этап последовательности.',
                ], 422);
            }

            $allowedStatuses = $targetStage->allowed_statuses ?? [];
            $targetStatus = $validated['status'] ?? ($allowedStatuses[0] ?? null);

            if (! $targetStatus || ! in_array($targetStatus, $allowedStatuses, true)) {
                $available = empty($allowedStatuses)
                    ? 'нет'
                    : implode(', ', $allowedStatuses);

                return response()->json([
                    'message' => "Статус «{$targetStatus}» не разрешен на этапе «{$targetStage->title}». Доступные статусы: {$available}.",
                ], 422);
            }

            $application->update([
                'status' => $targetStatus,
                'current_stage_id' => $targetStage->id,
            ]);

            $this->recordTransition(
                $application,
                $oldStatus,
                $targetStatus,
                'next_stage',
                $user,
                $currentStage,
                $targetStage,
            );
        }

        if ($action === 'revision') {
            if ($application->status === self::STATUS_REVISION) {
                return response()->json([
                    'message' => 'Заявка уже находится на исправлении.',
                ], 422);
            }

            if (! in_array(self::STATUS_REVISION, $currentStage->allowed_statuses ?? [], true)) {
                return response()->json([
                    'message' => "На этапе «{$currentStage->title}» возврат на исправление не предусмотрен.",
                ], 422);
            }

            $application->update([
                'status' => self::STATUS_REVISION,
                'current_stage_id' => $currentStage->id,
            ]);

            $this->recordTransition(
                $application,
                $oldStatus,
                self::STATUS_REVISION,
                'revision',
                $user,
                $currentStage,
                $currentStage,
            );
        }

        if ($action === 'reject') {
            if (! in_array(self::STATUS_REJECTED, $currentStage->allowed_statuses ?? [], true)) {
                return response()->json([
                    'message' => "На этапе «{$currentStage->title}» отклонение заявки не предусмотрено.",
                ], 422);
            }

            $application->update([
                'status' => self::STATUS_REJECTED,
                'current_stage_id' => $currentStage->id,
            ]);

            $this->recordTransition(
                $application,
                $oldStatus,
                self::STATUS_REJECTED,
                'rejected',
                $user,
                $currentStage,
                $currentStage,
            );
        }

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.06 организатор меняет статус поданной заявки в том числе возвращает ее на исправление
    // 01.07 ручная смена статуса оставлена только для мероприятий без настроенных этапов отбора
    public function updateStatus(Request $request, Application $application): JsonResponse
    {
        $user = $request->user();

        if (! $this->canManage($user)) {
            return response()->json([
                'message' => 'Недостаточно прав для изменения статуса заявки.',
            ], 403);
        }

        if (SelectionStage::where('event_id', $application->event_id)->exists()) {
            return response()->json([
                'message' => 'Для мероприятия настроены этапы отбора, используйте перевод заявки по этапам.',
            ], 422);
        }

        $validated = $request->validate([
            'status' => ['required', 'in:' . implode(',', self::ORGANIZER_STATUSES)],
        ]);

        if (! $application->versions()->exists()) {
            return response()->json([
                'message' => 'Нельзя менять статус черновика, который еще не отправлен.',
            ], 422);
        }

        $oldStatus = $application->status;
        $application->update([
            'status' => $validated['status'],
        ]);

        if ($oldStatus !== $validated['status']) {
            $this->recordTransition(
                $application,
                $oldStatus,
                $validated['status'],
                'status_changed',
                $user,
            );
        }

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.06 загрузка файла ответа участником в приватное хранилище в папку конкретного мероприятия и номинации
    public function uploadFile(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $this->isParticipant($user)) {
            return response()->json([
                'message' => 'Загружать файлы заявки могут только участники.',
            ], 403);
        }

        $validated = $request->validate([
            'event_id' => ['required', 'integer', 'exists:events,id'],
            'nomination_id' => ['required', 'integer', 'exists:nominations,id'],
            'file' => [
                'required',
                'file',
                'max:51200',
                'mimes:pdf,doc,docx,xls,xlsx,ppt,pptx,txt,rtf,zip,rar,jpg,jpeg,png,gif,webp,mp3,mp4,mov',
            ],
        ]);

        $event = Event::findOrFail($validated['event_id']);
        $nomination = $this->findNomination($event, (int) $validated['nomination_id']);

        if (! $nomination) {
            return response()->json([
                'message' => 'Номинация не относится к выбранному мероприятию.',
            ], 422);
        }

        if ($event->status !== 'Приём заявок') {
            return response()->json([
                'message' => 'Прием заявок по этому мероприятию сейчас закрыт.',
            ], 422);
        }

        $file = $request->file('file');
        $path = $file->store("applications/{$event->id}/{$nomination->id}", 'local');

        return response()->json([
            'data' => [
                'name' => $file->getClientOriginalName(),
                'path' => $path,
                'size' => $file->getSize(),
            ],
        ], 201);
    }

    // 01.06 скачивание файла из сохраненной версии: доступно владельцу заявки и организаторам
    // 01.08 члену жюри файл доступен только при наличии назначения на эту заявку
    public function downloadFile(
        Request $request,
        ApplicationVersion $applicationVersion,
        string $field,
    ): StreamedResponse|JsonResponse {
        $user = $request->user();
        $application = $applicationVersion->application;

        $hasAccess = $this->canManage($user)
            || $application->user_id === $user->id
            || $this->juryHasAccessToApplication($user, $application);

        if (! $hasAccess) {
            return response()->json([
                'message' => 'Нет доступа к файлу этой заявки.',
            ], 403);
        }

        $answers = $applicationVersion->answers ?? [];
        $value = $answers[$field] ?? null;

        if (! is_array($value) || empty($value['path']) || ! is_string($value['path'])) {
            return response()->json([
                'message' => 'Файл не прикреплен к этому полю.',
            ], 404);
        }

        $path = $value['path'];
        $expectedPrefix = "applications/{$application->event_id}/{$application->nomination_id}/";

        if (
            str_contains($path, '..')
            || ! str_starts_with($path, $expectedPrefix)
            || ! Storage::disk('local')->exists($path)
        ) {
            return response()->json([
                'message' => 'Файл не найден в хранилище.',
            ], 404);
        }

        $name = is_string($value['name'] ?? null) ? $value['name'] : basename($path);

        return Storage::disk('local')->download($path, $name);
    }
}
