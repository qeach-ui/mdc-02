<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\NominationController;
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
});
