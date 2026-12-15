<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Models\TabletDevice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class DeviceController extends Controller
{
    /** Status check the welcome screen makes on load. Works without a token so it can explain what is wrong. */
    public function status(Request $request): JsonResponse
    {
        $tablet = TabletDevice::findByToken($request->header('X-Device-Token'));
        if (! $tablet) {
            return response()->json(['status' => 'not_registered']);
        }
        $tablet->forceFill(['last_seen_at' => now()])->saveQuietly();

        return response()->json([
            'status' => $tablet->active ? (Setting::get('submissions_open') ? 'ready' : 'closed') : 'disabled',
            'device_code' => $tablet->device_code,
            'device_name' => $tablet->device_name,
        ]);
    }

    /** Exchanges a one-time pairing code (shown to the organiser in the admin portal) for a device token. */
    public function pair(Request $request): JsonResponse
    {
        $data = $request->validate(['pairing_code' => ['required', 'string', 'max:20']]);
        $code = strtoupper(preg_replace('/[^A-Za-z0-9]/', '', $data['pairing_code']));
        $tablet = TabletDevice::where('pairing_code_hash', TabletDevice::hashSecret($code))->first();

        if (! $tablet || ! $tablet->pairing_expires_at || $tablet->pairing_expires_at->isPast()) {
            return response()->json(['message' => 'This pairing code is invalid or has expired. Generate a new one in Admin → Tablet Management.'], 422);
        }

        $token = Str::random(64);
        $tablet->forceFill([
            'secure_device_token_hash' => TabletDevice::hashSecret($token),
            'pairing_code_hash' => null,
            'pairing_expires_at' => null,
            'paired_at' => now(),
            'last_seen_at' => now(),
        ])->save();

        return response()->json([
            'device_token' => $token,
            'device_code' => $tablet->device_code,
            'device_name' => $tablet->device_name,
            'active' => $tablet->active,
        ]);
    }
}
