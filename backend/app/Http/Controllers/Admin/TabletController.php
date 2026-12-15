<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\TabletDevice;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TabletController extends Controller
{
    private const PAIRING_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public function index(): JsonResponse
    {
        $tablets = TabletDevice::withCount('submissions')->orderBy('device_code')->get()->map(fn (TabletDevice $t) => $this->present($t));

        return response()->json(['tablets' => $tablets]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'device_code' => ['required', 'string', 'max:40', 'regex:/^[A-Za-z0-9_-]+$/', 'unique:tablet_devices,device_code'],
            'device_name' => ['required', 'string', 'max:120'],
            'active' => ['sometimes', 'boolean'],
        ]);
        $tablet = TabletDevice::create($data + ['active' => true]);
        $code = $this->issuePairingCode($tablet);

        return response()->json(['tablet' => $this->present($tablet->loadCount('submissions')), 'pairing_code' => $code], 201);
    }

    public function update(Request $request, TabletDevice $tablet): JsonResponse
    {
        $data = $request->validate([
            'device_code' => ['sometimes', 'string', 'max:40', 'regex:/^[A-Za-z0-9_-]+$/', Rule::unique('tablet_devices', 'device_code')->ignore($tablet->id)],
            'device_name' => ['sometimes', 'string', 'max:120'],
            'active' => ['sometimes', 'boolean'],
        ]);
        $tablet->update($data);

        return response()->json(['tablet' => $this->present($tablet->loadCount('submissions'))]);
    }

    /** Issues a new one-time pairing code. The tablet's existing token is revoked immediately. */
    public function pairingCode(TabletDevice $tablet): JsonResponse
    {
        $code = $this->issuePairingCode($tablet, revoke: true);

        return response()->json(['tablet' => $this->present($tablet->loadCount('submissions')), 'pairing_code' => $code]);
    }

    public function unpair(TabletDevice $tablet): JsonResponse
    {
        $tablet->forceFill(['secure_device_token_hash' => null, 'pairing_code_hash' => null, 'pairing_expires_at' => null, 'paired_at' => null])->save();

        return response()->json(['tablet' => $this->present($tablet->loadCount('submissions'))]);
    }

    public function destroy(TabletDevice $tablet): JsonResponse
    {
        if ($tablet->submissions()->exists()) {
            return response()->json(['message' => 'This tablet has submissions, so it cannot be deleted. Deactivate it instead.'], 422);
        }
        $tablet->delete();

        return response()->json(['ok' => true]);
    }

    private function issuePairingCode(TabletDevice $tablet, bool $revoke = false): array
    {
        do {
            $raw = '';
            for ($i = 0; $i < 8; $i++) {
                $raw .= self::PAIRING_ALPHABET[random_int(0, strlen(self::PAIRING_ALPHABET) - 1)];
            }
        } while (TabletDevice::where('pairing_code_hash', TabletDevice::hashSecret($raw))->exists());

        $fill = ['pairing_code_hash' => TabletDevice::hashSecret($raw), 'pairing_expires_at' => now()->addHours(24)];
        if ($revoke) {
            $fill += ['secure_device_token_hash' => null, 'paired_at' => null];
        }
        $tablet->forceFill($fill)->save();

        // Shown once to the organiser; only its hash is stored.
        return ['code' => substr($raw, 0, 4).'-'.substr($raw, 4), 'expires_at' => $tablet->pairing_expires_at];
    }

    private function present(TabletDevice $t): array
    {
        return [
            'id' => $t->id,
            'device_code' => $t->device_code,
            'device_name' => $t->device_name,
            'active' => $t->active,
            'paired' => $t->isPaired(),
            'paired_at' => $t->paired_at,
            'pairing_pending' => $t->pairing_code_hash !== null && $t->pairing_expires_at?->isFuture(),
            'pairing_expires_at' => $t->pairing_expires_at,
            'last_seen_at' => $t->last_seen_at,
            'submissions_count' => $t->submissions_count ?? 0,
        ];
    }
}
