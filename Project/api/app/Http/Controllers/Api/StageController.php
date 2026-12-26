<?php

// 01.07 контроллер этапов отбора: создание, изменение и удаление этапов мероприятия с проверкой прав организатора

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\SelectionStage;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StageController extends Controller
{
    private const ALLOWED_STATUSES = [
        'На проверке',
        'На исправлении',
        'Принята',
        'Отклонена',
    ];

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    // 01.07 список этапов выбранного мероприятия в порядке прохождения
    public function index(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user()) && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра этапов черновика мероприятия.',
            ], 403);
        }

        return response()->json([
            'data' => $event->stages()->get(),
        ]);
    }

    // 01.07 создание этапа отбора в последовательности мероприятия
    public function store(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для создания этапа отбора.',
            ], 403);
        }

        $validated = $this->validateStage($request, $event);

        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        $stage = $event->stages()->create($validated);

        return response()->json([
            'data' => $stage,
        ], 201);
    }

    // 01.07 изменение названия, порядка, сроков, условий и разрешенных статусов этапа
    public function update(Request $request, SelectionStage $stage): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для изменения этапа отбора.',
            ], 403);
        }

        $validated = $this->validateStage($request, $stage->event, $stage);

        if ($validated instanceof JsonResponse) {
            return $validated;
        }

        $stage->update($validated);

        return response()->json([
            'data' => $stage,
        ]);
    }

    // 01.07 удаление этапа, если на нем нет заявок
    public function destroy(Request $request, SelectionStage $stage): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для удаления этапа отбора.',
            ], 403);
        }

        if ($stage->applications()->exists()) {
            return response()->json([
                'message' => 'Нельзя удалить этап, на котором сейчас находятся заявки.',
            ], 422);
        }

        $stage->delete();

        return response()->json([
            'message' => 'Этап отбора удален.',
        ]);
    }

    // 01.07 общая проверка полей этапа и уникальности порядка внутри мероприятия
    private function validateStage(
        Request $request,
        Event $event,
        ?SelectionStage $stage = null,
    ): array|JsonResponse {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'sort_order' => ['required', 'integer', 'min:1', 'max:1000'],
            'starts_at' => ['required', 'date'],
            'ends_at' => ['required', 'date', 'after_or_equal:starts_at'],
            'description' => ['required', 'string'],
            'allowed_statuses' => ['required', 'array', 'min:1'],
            'allowed_statuses.*' => ['string', 'in:' . implode(',', self::ALLOWED_STATUSES)],
        ]);

        $duplicateOrder = $event->stages()
            ->where('sort_order', $validated['sort_order'])
            ->when($stage, fn ($query) => $query->where('id', '!=', $stage->id))
            ->exists();

        if ($duplicateOrder) {
            $message = 'Этап с таким порядковым номером уже существует в этом мероприятии.';

            return response()->json([
                'message' => $message,
                'errors' => [
                    'sort_order' => [$message],
                ],
            ], 422);
        }

        $validated['allowed_statuses'] = array_values(
            array_unique($validated['allowed_statuses']),
        );

        return $validated;
    }
}
