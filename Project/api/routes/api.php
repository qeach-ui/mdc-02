<?php

use App\Http\Controllers\Api\ApplicationController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EvaluationController;
use App\Http\Controllers\Api\EvaluationCriteriaController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\JuryAssignmentController;
use App\Http\Controllers\Api\NominationController;
use App\Http\Controllers\Api\StageController;
use Illuminate\Support\Facades\Route;

Route::post('/login', [AuthController::class, 'login']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', [AuthController::class, 'me']);
    Route::post('/logout', [AuthController::class, 'logout']);

    Route::get('/events', [EventController::class, 'index']);
    Route::post('/events', [EventController::class, 'store']);
    Route::put('/events/{event}', [EventController::class, 'update']);

    // 01.05 маршруты для номинаций и полей формы выбранного мероприятия
    Route::get('/events/{event}/nominations', [NominationController::class, 'index']);
    Route::post('/events/{event}/nominations', [NominationController::class, 'store']);
    Route::delete('/nominations/{nomination}', [NominationController::class, 'destroy']);
    Route::post('/nominations/{nomination}/fields', [NominationController::class, 'storeField']);
    Route::delete('/form-fields/{formField}', [NominationController::class, 'destroyField']);

    // 01.06 маршруты заявок участников, версий, файлов и смены статуса организатором
    Route::get('/events/{event}/applications', [ApplicationController::class, 'index']);
    Route::get('/applications/{application}', [ApplicationController::class, 'show']);
    Route::post('/applications/draft', [ApplicationController::class, 'saveDraft']);
    Route::post('/applications/submit', [ApplicationController::class, 'submit']);
    Route::patch('/applications/{application}/status', [ApplicationController::class, 'updateStatus']);
    Route::post('/applications/upload-file', [ApplicationController::class, 'uploadFile']);
    Route::get('/application-versions/{applicationVersion}/files/{field}', [ApplicationController::class, 'downloadFile']);

    // 01.07 маршруты этапов отбора и переходов заявок по настроенной последовательности
    Route::get('/events/{event}/stages', [StageController::class, 'index']);
    Route::post('/events/{event}/stages', [StageController::class, 'store']);
    Route::put('/stages/{stage}', [StageController::class, 'update']);
    Route::delete('/stages/{stage}', [StageController::class, 'destroy']);
    Route::patch('/applications/{application}/transition', [ApplicationController::class, 'transition']);

    // 01.08 назначения членов жюри на номинации, этапы отбора и отдельные заявки с историей изменений
    Route::get('/events/{event}/jury-assignments', [JuryAssignmentController::class, 'index']);
    Route::post('/events/{event}/jury-assignments', [JuryAssignmentController::class, 'store']);
    Route::delete('/jury-assignments/{juryAssignment}', [JuryAssignmentController::class, 'destroy']);

    // 01.09 критерии оценивания для номинаций и этапов, внесение баллов судьями и расчет итогов
    Route::get('/events/{event}/evaluation-criteria', [EvaluationCriteriaController::class, 'index']);
    Route::post('/events/{event}/evaluation-criteria', [EvaluationCriteriaController::class, 'store']);
    Route::put('/evaluation-criteria/{evaluationCriterion}', [EvaluationCriteriaController::class, 'update']);
    Route::delete('/evaluation-criteria/{evaluationCriterion}', [EvaluationCriteriaController::class, 'destroy']);
    Route::get('/events/{event}/evaluations', [EvaluationController::class, 'index']);
    Route::put('/applications/{application}/evaluation-scores', [EvaluationController::class, 'saveScores']);
});
