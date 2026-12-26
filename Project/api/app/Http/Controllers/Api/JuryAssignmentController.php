<?php

// 01.08 контроллер назначений жюри: организатор видит назначения и историю, выдает и снимает доступ к номинациям, этапам и заявкам

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Event;
use App\Models\JuryAssignment;
use App\Models\JuryAssignmentHistory;
use App\Models\Nomination;
use App\Models\SelectionStage;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class JuryAssignmentController extends Controller
{
    private function canManage(User $user): bool
    {
        return in_array($user->role, ['chief_organizer', 'organizer'], true);
    }

    // 01.08 объект назначения обязан относиться к выбранному мероприятию
    private function resolveTarget(
        Event $event,
        string $targetType,
        int $targetId,
    ): array|JsonResponse {
        if ($targetType === 'nomination') {
            $nomination = Nomination::where('event_id', $event->id)->find($targetId);

            if (! $nomination) {
                return response()->json([
                    'message' => 'Выбранная номинация не относится к этому мероприятию.',
                ], 422);
            }

            return [
                'label' => "Номинация «{$nomination->title}»",
            ];
        }

        if ($targetType === 'stage') {
            $stage = SelectionStage::where('event_id', $event->id)->find($targetId);

            if (! $stage) {
                return response()->json([
                    'message' => 'Выбранный этап не относится к этому мероприятию.',
                ], 422);
            }

            return [
                'label' => "Этап «{$stage->title}»",
            ];
        }

        $application = Application::with(['user', 'nomination'])
            ->where('event_id', $event->id)
            ->find($targetId);

        if (! $application) {
            return response()->json([
                'message' => 'Выбранная заявка не относится к этому мероприятию.',
            ], 422);
        }

        if (! $application->versions()->exists()) {
            return response()->json([
                'message' => 'Нельзя назначить жюри на черновик, который еще не отправлен.',
            ], 422);
        }

        $userName = $application->user?->name ?? 'Участник';
        $nominationTitle = $application->nomination?->title ?? 'Номинация';

        return [
            'label' => "Заявка №{$application->id}: {$userName} — {$nominationTitle}",
        ];
    }

    // 01.08 список активных назначений: организатор видит все и историю, член жюри только свои назначения
    public function index(Request $request, Event $event): JsonResponse
    {
        $user = $request->user();
        $canManage = $this->canManage($user);

        if (! $canManage && $user->role !== 'jury') {
            return response()->json([
                'message' => 'Раздел назначений доступен организаторам и членам жюри.',
            ], 403);
        }

        if (! $canManage && $event->status === 'Черновик') {
            return response()->json([
                'message' => 'Недостаточно прав для просмотра назначений черновика мероприятия.',
            ], 403);
        }

        $assignmentsQuery = JuryAssignment::query()
            ->where('event_id', $event->id)
            ->with(['user', 'creator'])
            ->orderByDesc('id');

        if (! $canManage) {
            $assignmentsQuery->where('user_id', $user->id);
        }

        $history = $canManage
            ? JuryAssignmentHistory::where('event_id', $event->id)
                ->orderByDesc('id')
                ->get()
            : [];

        $juryMembers = $canManage
            ? User::where('role', 'jury')
                ->orderBy('name')
                ->get(['id', 'name', 'email', 'role'])
            : [];

        return response()->json([
            'data' => $assignmentsQuery->get(),
            'history' => $history,
            'jury_members' => $juryMembers,
        ]);
    }

    // 01.08 выдача назначения члену жюри с записью в историю
    public function store(Request $request, Event $event): JsonResponse
    {
        $actor = $request->user();

        if (! $this->canManage($actor)) {
            return response()->json([
                'message' => 'Недостаточно прав для назначения жюри.',
            ], 403);
        }

        $validated = $request->validate([
            'jury_user_id' => ['required', 'integer', 'exists:users,id'],
            'target_type' => ['required', 'in:nomination,stage,application'],
            'target_id' => ['required', 'integer'],
        ]);

        $juryUser = User::find($validated['jury_user_id']);

        if (! $juryUser || $juryUser->role !== 'jury') {
            return response()->json([
                'message' => 'Выбранный пользователь не является членом жюри.',
            ], 422);
        }

        $target = $this->resolveTarget(
            $event,
            $validated['target_type'],
            (int) $validated['target_id'],
        );

        if ($target instanceof JsonResponse) {
            return $target;
        }

        $duplicate = JuryAssignment::where('event_id', $event->id)
            ->where('user_id', $juryUser->id)
            ->where('target_type', $validated['target_type'])
            ->where('target_id', (int) $validated['target_id'])
            ->exists();

        if ($duplicate) {
            return response()->json([
                'message' => 'Такое назначение уже существует.',
            ], 422);
        }

        $assignment = DB::transaction(function () use (
            $event,
            $juryUser,
            $validated,
            $target,
            $actor,
        ): JuryAssignment {
            $assignment = JuryAssignment::create([
                'event_id' => $event->id,
                'user_id' => $juryUser->id,
                'target_type' => $validated['target_type'],
                'target_id' => (int) $validated['target_id'],
                'target_label' => $target['label'],
                'created_by' => $actor->id,
            ]);

            JuryAssignmentHistory::create([
                'event_id' => $event->id,
                'user_id' => $juryUser->id,
                'user_name' => $juryUser->name,
                'target_type' => $validated['target_type'],
                'target_id' => (int) $validated['target_id'],
                'target_label' => $target['label'],
                'action' => 'assigned',
                'actor_id' => $actor->id,
                'actor_name' => $actor->name,
            ]);

            return $assignment;
        });

        $assignment->load(['user', 'creator']);

        return response()->json([
            'data' => $assignment,
        ], 201);
    }

    // 01.08 снятие назначения с записью в историю, сама запись истории остается
    public function destroy(Request $request, JuryAssignment $juryAssignment): JsonResponse
    {
        $actor = $request->user();

        if (! $this->canManage($actor)) {
            return response()->json([
                'message' => 'Недостаточно прав для снятия назначения жюри.',
            ], 403);
        }

        DB::transaction(function () use ($juryAssignment, $actor): void {
            JuryAssignmentHistory::create([
                'event_id' => $juryAssignment->event_id,
                'user_id' => $juryAssignment->user_id,
                'user_name' => $juryAssignment->user?->name ?? 'Пользователь удален',
                'target_type' => $juryAssignment->target_type,
                'target_id' => $juryAssignment->target_id,
                'target_label' => $juryAssignment->target_label,
                'action' => 'removed',
                'actor_id' => $actor->id,
                'actor_name' => $actor->name,
            ]);

            $juryAssignment->delete();
        });

        return response()->json([
            'message' => 'Назначение снято.',
        ]);
    }
}
