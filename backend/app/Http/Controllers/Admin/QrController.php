<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FeedbackSubmission;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * Admin → QR Feedback: one event QR code that participants scan to answer on their own phones.
 * Tablets are unaffected by anything here.
 */
class QrController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json($this->state());
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate(['enabled' => ['required', 'boolean']]);
        if ($data['enabled'] && Setting::get('qr_token') === '') {
            Setting::put('qr_token', $this->newToken());
        }
        Setting::put('qr_enabled', $data['enabled']);

        return response()->json($this->state());
    }

    /** Issues a new link: every previously printed or shared QR code stops working immediately. */
    public function regenerate(): JsonResponse
    {
        Setting::put('qr_token', $this->newToken());

        return response()->json($this->state());
    }

    private function state(): array
    {
        $token = (string) Setting::get('qr_token');

        return [
            'enabled' => (bool) Setting::get('qr_enabled'),
            'submissions_open' => (bool) Setting::get('submissions_open'),
            'url' => $token !== '' ? rtrim((string) config('app.url'), '/').'/q/'.$token : null,
            'submissions' => FeedbackSubmission::where('channel', 'qr')->count(),
        ];
    }

    private function newToken(): string
    {
        // 32 URL-safe characters (~190 bits): cannot be guessed, short enough for a scannable QR code.
        return Str::random(32);
    }
}
