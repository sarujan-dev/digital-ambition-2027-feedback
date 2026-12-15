<?php

namespace App\Http\Middleware;

use App\Models\Setting;
use App\Models\TabletDevice;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Who may load the questionnaire and submit feedback:
 *  - a paired event tablet (X-Device-Token, unchanged behaviour), or
 *  - a participant's own phone that scanned the event QR code (X-QR-Token), while QR collection is
 *    switched on in Admin → QR Feedback. Regenerating the QR link invalidates older codes.
 * A tablet token always takes precedence, so tablets behave exactly as before.
 */
class AuthenticateAudience
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->header('X-Device-Token')) {
            return app(AuthenticateTablet::class)->handle($request, function (Request $request) use ($next) {
                $request->attributes->set('channel', 'tablet');

                return $next($request);
            });
        }

        $qr = $request->header('X-QR-Token');
        if (is_string($qr) && $qr !== '') {
            $state = self::qrState($qr);
            if ($state === 'invalid') {
                return response()->json(['code' => 'qr_invalid', 'message' => 'This QR code is no longer valid. Please scan the latest event QR code.'], 401);
            }
            if ($state === 'disabled') {
                return response()->json(['code' => 'qr_disabled', 'message' => 'Feedback by QR code is currently not available.'], 403);
            }
            $request->attributes->set('channel', 'qr');
            $request->attributes->set('tablet', null);

            return $next($request);
        }

        return response()->json(['code' => 'device_not_registered', 'message' => 'This tablet has not been set up. Please ask an organiser.'], 401);
    }

    /** "ready", "disabled" (QR collection switched off) or "invalid" (unknown or replaced code). */
    public static function qrState(string $token): string
    {
        $current = (string) Setting::get('qr_token');
        if ($current === '' || ! hash_equals($current, $token)) {
            return 'invalid';
        }

        return Setting::get('qr_enabled') ? 'ready' : 'disabled';
    }
}
