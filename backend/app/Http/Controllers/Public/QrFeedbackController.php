<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Http\Middleware\AuthenticateAudience;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QrFeedbackController extends Controller
{
    /** Status of the QR code a phone scanned: ready, closed, qr_disabled or qr_invalid. */
    public function status(Request $request): JsonResponse
    {
        $token = (string) $request->header('X-QR-Token', '');
        $state = $token === '' ? 'invalid' : AuthenticateAudience::qrState($token);

        return response()->json(['status' => match ($state) {
            'ready' => Setting::get('submissions_open') ? 'ready' : 'closed',
            'disabled' => 'qr_disabled',
            default => 'qr_invalid',
        }]);
    }
}
