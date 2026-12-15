<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FeedbackSubmission extends Model
{
    protected $guarded = ['id'];

    protected function casts(): array
    {
        return [
            'submitted_at' => 'datetime',
            'is_minor' => 'boolean',
            'overall_rating' => 'integer',
        ];
    }

    public function answers(): HasMany
    {
        return $this->hasMany(FeedbackAnswer::class, 'submission_id');
    }

    public function consents(): HasMany
    {
        return $this->hasMany(ConsentRecord::class, 'submission_id');
    }

    public function tablet(): BelongsTo
    {
        return $this->belongsTo(TabletDevice::class, 'tablet_device_id');
    }

    public function version(): BelongsTo
    {
        return $this->belongsTo(QuestionnaireVersion::class, 'questionnaire_version_id');
    }
}
