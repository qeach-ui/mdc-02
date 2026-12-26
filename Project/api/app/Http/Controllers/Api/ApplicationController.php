<?php

// 01.06 контроллер заявок участников: черновики, отправка с проверкой обязательных полей, загрузка файлов, история версий и смена статуса организатором

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationVersion;
use App\Models\Event;
use App\Models\FormField;
use App\Models\Nomination;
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

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    private function isParticipant(User $user): bool
    {
        return $user->role === 'participant';
    }

    // 01.06 подгружаем связи заявки чтобы фронтенд сразу видел участника, номинацию и все версии
    private function loadApplication(Application $application): Application
    {
        return $application->load(['nomination', 'user', 'versions']);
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
    public function index(Request $request, Event $event): JsonResponse
    {
        $user = $request->user();

        if (! $this->canManage($user) && ! $this->isParticipant($user)) {
            return response()->json([
                'message' => 'Раздел заявок доступен участникам и организаторам.',
            ], 403);
        }

        if (! $this->canManage($user) && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра заявок черновика мероприятия.',
            ], 403);
        }

        $query = Application::query()
            ->where('event_id', $event->id)
            ->with(['nomination', 'user', 'versions'])
            ->orderByDesc('updated_at')
            ->orderByDesc('id');

        if ($this->canManage($user)) {
            // 01.06 организатор видит только отправленные заявки, черновики участников ему не показываем
            $query->whereHas('versions');
        } else {
            $query->where('user_id', $user->id);
        }

        return response()->json([
            'data' => $query->get(),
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

        if ($event->status !== 'Прием заявок') {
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

        if ($event->status !== 'Прием заявок') {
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

        DB::transaction(function () use ($application, $answers): void {
            if (! $application->exists) {
                $application->status = self::STATUS_DRAFT;
            }

            $application->draft_answers = $answers;
            $application->save();

            $nextVersion = ((int) $application->versions()->max('version_number')) + 1;

            $application->versions()->create([
                'version_number' => $nextVersion,
                'answers' => $answers,
            ]);

            $application->status = self::STATUS_REVIEW;
            $application->save();
        });

        return response()->json([
            'data' => $this->loadApplication($application),
        ]);
    }

    // 01.06 организатор меняет статус поданной заявки в том числе возвращает ее на исправление
    public function updateStatus(Request $request, Application $application): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для изменения статуса заявки.',
            ], 403);
        }

        $validated = $request->validate([
            'status' => ['required', 'in:' . implode(',', self::ORGANIZER_STATUSES)],
        ]);

        if (! $application->versions()->exists()) {
            return response()->json([
                'message' => 'Нельзя менять статус черновика, который еще не отправлен.',
            ], 422);
        }

        $application->update([
            'status' => $validated['status'],
        ]);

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

        if ($event->status !== 'Прием заявок') {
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
    public function downloadFile(
        Request $request,
        ApplicationVersion $applicationVersion,
        string $field,
    ): StreamedResponse|JsonResponse {
        $user = $request->user();
        $application = $applicationVersion->application;

        if (! $this->canManage($user) && $application->user_id !== $user->id) {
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
