<?php

// 01.05 контроллер категорий, номинаций и полей формы заявки с серверной проверкой роли и привязкой к мероприятию

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\FormField;
use App\Models\Nomination;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NominationController extends Controller
{
    private const ALLOWED_FIELD_TYPES = [
        'short_text',
        'long_text',
        'number',
        'date',
        'select',
        'file',
        'consent',
    ];

    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    // 01.05 возвращаем номинации и поля формы строго для выбранного мероприятия
    public function index(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user()) && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра черновика мероприятия.',
            ], 403);
        }

        $nominations = $event->nominations()
            ->with('formFields')
            ->orderBy('category')
            ->orderBy('id')
            ->get();

        return response()->json([
            'data' => $nominations,
        ]);
    }

    // 01.05 создание новой номинации внутри конкретного мероприятия
    public function store(Request $request, Event $event): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для создания номинации.',
            ], 403);
        }

        $validated = $request->validate([
            'category' => ['required', 'string', 'max:120'],
            'title' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string'],
            'requirements' => ['required', 'string'],
        ]);

        $nomination = $event->nominations()->create($validated);
        $nomination->load('formFields');

        return response()->json([
            'data' => $nomination,
        ], 201);
    }

    // 01.05 удаление номинации вместе с её полями формы
    public function destroy(Request $request, Nomination $nomination): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для удаления номинации.',
            ], 403);
        }

        $nomination->delete();

        return response()->json([
            'message' => 'Номинация удалена.',
        ]);
    }

    // 01.05 добавление поля формы к выбранной номинации из ограниченного списка 7 типов
    public function storeField(Request $request, Nomination $nomination): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для настройки формы заявки.',
            ], 403);
        }

        $validated = $request->validate([
            'label' => ['required', 'string', 'max:255'],
            'type' => ['required', 'in:' . implode(',', self::ALLOWED_FIELD_TYPES)],
            'is_required' => ['required', 'boolean'],
            'options' => ['nullable', 'array'],
            'options.*' => ['string', 'max:120'],
        ]);

        $options = $validated['type'] === 'select'
            ? array_values(array_filter(array_map('trim', $validated['options'] ?? [])))
            : null;

        if ($validated['type'] === 'select' && empty($options)) {
            return response()->json([
                'message' => 'Для поля «Выбор варианта» укажите хотя бы один вариант.',
            ], 422);
        }

        $nextOrder = ((int) $nomination->formFields()->max('sort_order')) + 1;

        $field = $nomination->formFields()->create([
            'label' => $validated['label'],
            'type' => $validated['type'],
            'is_required' => $validated['is_required'],
            'options' => $options,
            'sort_order' => $nextOrder,
        ]);

        return response()->json([
            'data' => $field,
        ], 201);
    }

    // 01.05 удаление одного поля из формы номинации
    public function destroyField(Request $request, FormField $formField): JsonResponse
    {
        if (! $this->canManage($request->user())) {
            return response()->json([
                'message' => 'Недостаточно прав для удаления поля формы.',
            ], 403);
        }

        $formField->delete();

        return response()->json([
            'message' => 'Поле удалено.',
        ]);
    }
}
