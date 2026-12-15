<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Question extends Model
{
    public const TYPES = ['text', 'textarea', 'single', 'multiple', 'rating', 'dropdown'];

    public const CHOICE_TYPES = ['single', 'multiple', 'dropdown', 'rating'];

    public const TEXT_TYPES = ['text', 'textarea'];

    protected $fillable = [
        'questionnaire_version_id', 'questionnaire_section_id', 'question_key', 'question_text',
        'description', 'question_type', 'required', 'display_order', 'active', 'translations',
    ];

    protected function casts(): array
    {
        return [
            'required' => 'boolean',
            'active' => 'boolean',
            'translations' => 'array',
        ];
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(QuestionnaireVersion::class, 'questionnaire_version_id');
    }

    public function section(): BelongsTo
    {
        return $this->belongsTo(QuestionnaireSection::class, 'questionnaire_section_id');
    }

    public function options(): HasMany
    {
        return $this->hasMany(QuestionOption::class)->orderBy('display_order');
    }

    public function hasOptions(): bool
    {
        return in_array($this->question_type, self::CHOICE_TYPES, true);
    }
}
