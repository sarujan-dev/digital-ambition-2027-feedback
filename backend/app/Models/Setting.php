<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Setting extends Model
{
    protected $primaryKey = 'key';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['key', 'value'];

    /** Defaults; every value is editable from Admin → Settings. */
    public const DEFAULTS = [
        'submissions_open' => true,
        // guardian_consent: under-18s may take part when a parent/guardian confirms consent on the tablet.
        // not_permitted: under-18s are asked to speak to an organiser and cannot submit.
        'minor_policy' => 'guardian_consent',
        'consent_text_version' => '2026-12-v1',
        'success_auto_reset_seconds' => 90,
        'idle_reset_minutes' => 10,
        // QR feedback: participants scan one event QR code and answer on their own phone.
        // Off until an organiser switches it on; regenerating the token invalidates printed/old codes.
        'qr_enabled' => false,
        'qr_token' => '',
    ];

    public static function allValues(): array
    {
        return Cache::remember('settings.all', 60, function () {
            $stored = static::query()->pluck('value', 'key')->map(fn ($v) => json_decode($v, true))->all();

            return array_merge(self::DEFAULTS, array_intersect_key($stored, self::DEFAULTS));
        });
    }

    public static function get(string $key): mixed
    {
        return static::allValues()[$key] ?? null;
    }

    public static function put(string $key, mixed $value): void
    {
        static::updateOrCreate(['key' => $key], ['value' => json_encode($value)]);
        Cache::forget('settings.all');
    }
}
