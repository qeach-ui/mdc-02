<?php

// 01.04 контроллер мероприятий: список, создание и редактирование с серверной проверкой роли

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class EventController extends Controller
{
    // 01.04 вспомогательная проверка прав: управлять мероприятиями могут только chief_organizer и organizer
    private function canManageEvents(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    public function index(Request $request): JsonResponse
    {
        $query = Event::query()->orderByDesc('id');

        // 01.04 участникам, жюри и наблюдателям показываем только опубликованные мероприятия (без черновиков)
        if (! $this->canManageEvents($request->user())) {
            $query->where('status', '!=', 'Черновик');
        }

        return response()->json([
            'data' => $query->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        // 01.04 серверная проверка прав при создании, если запрос отправил участник возвращаем 403
        if (! $this->canManageEvents($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для создания мероприятия.',
            ], 403);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'type' => ['required', 'string', 'max:120'],
            'format' => ['required', 'string', 'max:60'],
            'dates' => ['required', 'string', 'max:120'],
            'application_deadline' => ['required', 'string', 'max:120'],
            'status' => ['required', 'in:Черновик,Приём заявок,Идёт оценивание'],
            'summary' => ['nullable', 'string', 'max:255'],
            'description' => ['required', 'string'],
        ]);

        $event = Event::create([
            ...$validated,
            'summary' => $validated['summary'] ?: mb_substr($validated['description'], 0, 120),
            'created_by' => $request->user()->id,
        ]);

        return response()->json([
            'data' => $event,
        ], 201);
    }

    public function update(Request $request, Event $event): JsonResponse
    {
        // 01.04 серверная проверка прав при редактировании, прямой запрос от участника отклоняется с кодом 403
        if (! $this->canManageEvents($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для редактирования мероприятия.',
            ], 403);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'type' => ['required', 'string', 'max:120'],
            'format' => ['required', 'string', 'max:60'],
            'dates' => ['required', 'string', 'max:120'],
            'application_deadline' => ['required', 'string', 'max:120'],
            'status' => ['required', 'in:Черновик,Приём заявок,Идёт оценивание'],
            'summary' => ['nullable', 'string', 'max:255'],
            'description' => ['required', 'string'],
        ]);

        $event->update([
            ...$validated,
            'summary' => $validated['summary'] ?: mb_substr($validated['description'], 0, 120),
        ]);

        return response()->json([
            'data' => $event,
        ]);
    }
}
