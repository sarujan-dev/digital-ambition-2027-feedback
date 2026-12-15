<?php

namespace App\Services;

use App\Models\Question;
use App\Support\Catalog;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

class WrittenFeedbackService
{
    public function __construct(private AnalyticsService $analytics) {}

    /** Keys of every free-text question that has ever existed, standard ones first. */
    public function questionKeys(): array
    {
        $keys = array_keys(Catalog::WRITTEN_KEYS);
        $extra = Question::whereIn('question_type', Question::TEXT_TYPES)->distinct()->pluck('question_key')->all();

        return array_values(array_unique(array_merge($keys, $extra)));
    }

    public function questionLabels(): array
    {
        $labels = [];
        foreach ($this->questionKeys() as $k) {
            $labels[$k] = Catalog::WRITTEN_KEYS[$k] ?? Question::where('question_key', $k)->orderByDesc('id')->value('question_text') ?? $k;
        }

        return $labels;
    }

    public function query(array $filters, ?string $questionKey = null, ?string $search = null): Builder
    {
        $q = DB::table('feedback_answers as a')
            ->join('feedback_submissions as s', 's.id', '=', 'a.submission_id')
            ->whereIn('a.question_key', $questionKey ? [$questionKey] : $this->questionKeys())
            ->whereNotNull('a.answer_text')
            ->whereIn('s.id', $this->analytics->query($filters)->select('id'))
            ->select([
                'a.id', 'a.question_key', 'a.question_text_snapshot', 'a.answer_text',
                's.id as submission_id', 's.reference_number', 's.participant_category', 's.government_office',
                's.age_category', 's.preferred_language', 's.submitted_at',
            ]);
        if ($search !== null && trim($search) !== '') {
            $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], trim($search)).'%';
            $q->where('a.answer_text', 'like', $like);
        }

        return $q;
    }
}
