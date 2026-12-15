<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuestionOption extends Model
{
    public $timestamps = false;

    protected $fillable = ['question_id', 'option_value', 'option_label', 'is_other', 'translations', 'display_order'];

    protected function casts(): array
    {
        return ['is_other' => 'boolean', 'translations' => 'array'];
    }

    public function question(): BelongsTo
    {
        return $this->belongsTo(Question::class);
    }
}
