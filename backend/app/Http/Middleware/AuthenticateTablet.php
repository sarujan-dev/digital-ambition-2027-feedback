<?php

namespace App\Http\Middleware;

use App\Models\TabletDevice;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Identifies the tablet from the secret device token it received when an organiser paired it.
 * Participants never enter anything; the identifier cannot be changed through the URL.
 */
class AuthenticateTablet
{
    public function handle(Request $request, Closure $next): Response
    {
        $tablet = TabletDevice::findByToken($request->header('X-Device-Token'));
        if (! $tablet) {
            return response()->json(['code' => 'device_not_registered', 'message' => 'This tablet has not been set up. Please ask an organiser.'], 401);
        }
        if (! $tablet->active) {
            return response()->json(['code' => 'device_disabled', 'message' => 'This tablet is currently unavailable.'], 403);
        }
        $request->attributes->set('tablet', $tablet);

        return $next($request);
    }
}
