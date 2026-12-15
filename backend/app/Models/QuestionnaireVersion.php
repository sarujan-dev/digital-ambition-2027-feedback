<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class QuestionnaireVersion extends Model
{
    protected $fillable = ['version_number', 'title', 'active', 'based_on_version_id'];

    protected function casts(): array
    {
        return ['active' => 'boolean'];
    }

    public function sections(): HasMany
    {
        return $this->hasMany(QuestionnaireSection::class)->orderBy('display_order');
    }

    public function questions(): HasMany
    {
        return $this->hasMany(Question::class)->orderBy('display_order');
    }

    public function submissions(): HasMany
    {
        return $this->hasMany(FeedbackSubmission::class);
    }

    public static function active(): ?self
    {
        return static::where('active', true)->orderByDesc('version_number')->first();
    }
}
