<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Admin;
use App\Models\Setting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

class SettingsController extends Controller
{
    public function show(): JsonResponse
    {
        return response()->json(['settings' => Setting::allValues()]);
    }

    public function update(Request $request): JsonResponse
    {
        $data = $request->validate([
            'submissions_open' => ['sometimes', 'boolean'],
            'minor_policy' => ['sometimes', Rule::in(['guardian_consent', 'not_permitted'])],
            'consent_text_version' => ['sometimes', 'string', 'max:30', 'regex:/^[A-Za-z0-9._-]+$/'],
            'success_auto_reset_seconds' => ['sometimes', 'integer', 'min:0', 'max:600'],
            'idle_reset_minutes' => ['sometimes', 'integer', 'min:0', 'max:120'],
        ]);
        foreach ($data as $k => $v) {
            Setting::put($k, $v);
        }

        return response()->json(['settings' => Setting::allValues()]);
    }

    public function admins(): JsonResponse
    {
        return response()->json(['admins' => Admin::orderBy('name')->get(['id', 'name', 'email', 'last_login_at', 'created_at'])]);
    }

    public function storeAdmin(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:admins,email'],
            'password' => ['required', Password::min(10)->letters()->numbers()],
        ]);
        $admin = Admin::create($data);

        return response()->json(['admin' => $admin->only(['id', 'name', 'email', 'created_at'])], 201);
    }

    public function destroyAdmin(Request $request, Admin $admin): JsonResponse
    {
        if ($admin->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot remove your own account.'], 422);
        }
        if (Admin::count() <= 1) {
            return response()->json(['message' => 'At least one administrator must remain.'], 422);
        }
        $admin->delete();

        return response()->json(['ok' => true]);
    }
}
