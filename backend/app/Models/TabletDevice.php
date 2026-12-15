<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class TabletDevice extends Model
{
    protected $fillable = ['device_code', 'device_name', 'active'];

    protected $hidden = ['secure_device_token_hash', 'pairing_code_hash'];

    protected function casts(): array
    {
        return [
            'active' => 'boolean',
            'pairing_expires_at' => 'datetime',
            'paired_at' => 'datetime',
            'last_seen_at' => 'datetime',
        ];
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(FeedbackSubmission::class);
    }

    public static function hashSecret(string $secret): string
    {
        return hash('sha256', $secret);
    }

    public static function findByToken(?string $token): ?self
    {
        if (! $token || strlen($token) < 32 || strlen($token) > 128) {
            return null;
        }

        return static::where('secure_device_token_hash', static::hashSecret($token))->first();
    }

    public function isPaired(): bool
    {
        return $this->secure_device_token_hash !== null;
    }
}
