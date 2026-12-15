<?php

use App\Http\Controllers\Admin\AnalyticsController;
use App\Http\Controllers\Admin\AuthController;
use App\Http\Controllers\Admin\ExportController;
use App\Http\Controllers\Admin\QuestionController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\SubmissionController;
use App\Http\Controllers\Admin\TabletController;
use App\Http\Controllers\Admin\WrittenFeedbackController;
use App\Http\Controllers\Public\DeviceController;
use App\Http\Controllers\Public\FeedbackController;
use App\Http\Controllers\Public\QrFeedbackController;
use App\Http\Controllers\Admin\QrController;
use Illuminate\Support\Facades\Route;

/*
| Audience portal. Stateless: no session, no cookies, no IP stored with submissions.
| Tablets authenticate with the secret device token issued during pairing; phones that scanned the
| event QR code send the QR token (only while QR collection is switched on).
*/
Route::prefix('public')->group(function () {
    Route::get('health', fn () => response()->json(['ok' => true, 'time' => now()->toIso8601String()]))->middleware('throttle:public');
    Route::get('device', [DeviceController::class, 'status'])->middleware('throttle:public');
    Route::post('device/pair', [DeviceController::class, 'pair'])->middleware('throttle:pairing');
    Route::get('qr', [QrFeedbackController::class, 'status'])->middleware('throttle:public');

    Route::middleware(['audience', 'throttle:public'])->group(function () {
        Route::get('questionnaire', [FeedbackController::class, 'questionnaire']);
        Route::post('submissions', [FeedbackController::class, 'submit'])->middleware('throttle:submissions');
    });
});

/*
| Admin portal. Session cookie authentication with CSRF protection (the "web" middleware group).
*/
Route::prefix('admin')->middleware('web')->group(function () {
    Route::get('csrf', fn () => response()->noContent());
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:admin-login');

    Route::middleware(['auth', 'throttle:admin'])->group(function () {
        Route::post('logout', [AuthController::class, 'logout']);
        Route::get('me', [AuthController::class, 'me']);
        Route::put('password', [AuthController::class, 'changePassword']);

        Route::get('meta', [AnalyticsController::class, 'meta']);
        Route::get('pulse', [AnalyticsController::class, 'pulse']);
        Route::get('analytics', [AnalyticsController::class, 'overview']);
        Route::get('analytics/compare', [AnalyticsController::class, 'compare']);
        Route::get('analytics/offices', [AnalyticsController::class, 'offices']);
        Route::get('analytics/questions', [AnalyticsController::class, 'questionList']);
        Route::get('analytics/questions/{key}', [AnalyticsController::class, 'question'])->where('key', '[a-z0-9_]+');

        Route::get('submissions', [SubmissionController::class, 'index']);
        Route::get('submissions/lookup', [SubmissionController::class, 'lookup']);
        Route::get('submissions/{submission}', [SubmissionController::class, 'show'])->whereNumber('submission');
        Route::get('submissions/{submission}/pdf', [SubmissionController::class, 'pdf'])->whereNumber('submission');

        Route::get('written-feedback', [WrittenFeedbackController::class, 'index']);
        Route::get('written-feedback/themes', [WrittenFeedbackController::class, 'themes']);

        Route::get('exports/submissions.{format}', [ExportController::class, 'submissions'])->where('format', 'csv|xlsx');
        Route::get('exports/institutions.xlsx', [ExportController::class, 'institutions']);
        Route::get('reports/{type}.pdf', [ExportController::class, 'report'])->where('type', '[a-z]+');

        Route::get('questionnaire', [QuestionController::class, 'index']);
        Route::get('questionnaire/versions/{version}', [QuestionController::class, 'version']);
        Route::post('questions', [QuestionController::class, 'store']);
        Route::put('questions/{question}', [QuestionController::class, 'update']);
        Route::post('questions/{question}/move', [QuestionController::class, 'move']);
        Route::delete('questions/{question}', [QuestionController::class, 'destroy']);
        Route::put('sections/{section}', [QuestionController::class, 'updateSection'])->whereNumber('section');

        Route::get('tablets', [TabletController::class, 'index']);
        Route::post('tablets', [TabletController::class, 'store']);
        Route::put('tablets/{tablet}', [TabletController::class, 'update']);
        Route::post('tablets/{tablet}/pairing-code', [TabletController::class, 'pairingCode']);
        Route::post('tablets/{tablet}/unpair', [TabletController::class, 'unpair']);
        Route::delete('tablets/{tablet}', [TabletController::class, 'destroy']);

        Route::get('qr', [QrController::class, 'show']);
        Route::put('qr', [QrController::class, 'update']);
        Route::post('qr/regenerate', [QrController::class, 'regenerate']);

        Route::get('settings', [SettingsController::class, 'show']);
        Route::put('settings', [SettingsController::class, 'update']);
        Route::get('admins', [SettingsController::class, 'admins']);
        Route::post('admins', [SettingsController::class, 'storeAdmin']);
        Route::delete('admins/{admin}', [SettingsController::class, 'destroyAdmin']);
    });
});
