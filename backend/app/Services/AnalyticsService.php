<?php

namespace App\Services;

use App\Models\FeedbackSubmission;
use App\Support\Catalog;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

/**
 * Aggregate statistics computed from stored submissions. Nothing here returns participant names:
 * analytics payloads contain counts, averages and institution names only.
 */
class AnalyticsService
{
    public function __construct(private QuestionnaireService $questionnaires) {}

    /** Normalises the filter input accepted by every analytics/export endpoint. */
    public static function filtersFrom(array $in): array
    {
        $list = fn ($v) => array_values(array_filter(is_array($v) ? $v : (is_string($v) && $v !== '' ? explode(',', $v) : []), 'strlen'));

        return [
            'category' => array_intersect($list($in['category'] ?? null), array_keys(Catalog::CATEGORIES)),
            'age' => array_intersect($list($in['age'] ?? null), array_keys(Catalog::AGE_CATEGORIES)),
            'language' => array_intersect($list($in['language'] ?? null), array_keys(Catalog::LANGUAGES)),
            'rating' => array_map('intval', array_intersect($list($in['rating'] ?? null), ['1', '2', '3', '4', '5'])),
            'support' => $list($in['support'] ?? null),
            'office' => is_string($in['office'] ?? null) && $in['office'] !== '' ? mb_substr($in['office'], 0, 190) : null,
            'tablet' => isset($in['tablet']) && is_numeric($in['tablet']) ? (int) $in['tablet'] : null,
            'channel' => array_values(array_intersect($list($in['channel'] ?? null), ['tablet', 'qr'])),
            'from' => self::date($in['from'] ?? null),
            'to' => self::date($in['to'] ?? null),
        ];
    }

    private static function date(mixed $v): ?string
    {
        return is_string($v) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $v) ? $v : null;
    }

    public function query(array $f): Builder
    {
        $q = FeedbackSubmission::query();
        if ($f['category'] ?? []) {
            $q->whereIn('participant_category', $f['category']);
        }
        if ($f['age'] ?? []) {
            $q->whereIn('age_category', $f['age']);
        }
        if ($f['language'] ?? []) {
            $q->whereIn('preferred_language', $f['language']);
        }
        if ($f['rating'] ?? []) {
            $q->whereIn('overall_rating', $f['rating']);
        }
        if ($f['support'] ?? []) {
            $q->whereIn('support_level', $f['support']);
        }
        if ($f['office'] ?? null) {
            $q->whereIn('government_office', $this->officeVariants($f['office']));
        }
        if ($f['tablet'] ?? null) {
            $q->where('tablet_device_id', $f['tablet']);
        }
        if ($f['channel'] ?? []) {
            $q->whereIn('channel', $f['channel']);
        }
        if ($f['from'] ?? null) {
            $q->where('submitted_at', '>=', CarbonImmutable::parse($f['from'])->startOfDay());
        }
        if ($f['to'] ?? null) {
            $q->where('submitted_at', '<=', CarbonImmutable::parse($f['to'])->endOfDay());
        }

        return $q;
    }

    /** Offices are typed freely, so names differing only in case, spacing or punctuation are grouped. */
    public static function normaliseOffice(string $name): string
    {
        $s = mb_strtolower($name);
        $s = preg_replace('/[\p{P}\p{S}]+/u', ' ', $s);

        return trim(preg_replace('/\s+/u', ' ', $s));
    }

    public function officeVariants(string $office): array
    {
        $key = self::normaliseOffice($office);

        return FeedbackSubmission::whereNotNull('government_office')->distinct()->pluck('government_office')
            ->filter(fn ($o) => self::normaliseOffice($o) === $key)->values()->all() ?: [$office];
    }

    /** @return array<int, array{name: string, count: int, variants: string[]}> */
    public function offices(array $f = []): array
    {
        $rows = $this->query(array_merge($f, ['office' => null]))
            ->whereNotNull('government_office')
            ->select('government_office', DB::raw('COUNT(*) as c'))
            ->groupBy('government_office')->get();

        $groups = [];
        foreach ($rows as $r) {
            $key = self::normaliseOffice($r->government_office);
            $g = $groups[$key] ?? ['name' => $r->government_office, 'count' => 0, 'variants' => [], 'top' => 0];
            $g['count'] += $r->c;
            $g['variants'][] = $r->government_office;
            if ($r->c > $g['top']) {
                [$g['name'], $g['top']] = [$r->government_office, $r->c];
            }
            $groups[$key] = $g;
        }
        $out = array_map(fn ($g) => ['name' => $g['name'], 'count' => $g['count'], 'variants' => $g['variants']], array_values($groups));
        usort($out, fn ($a, $b) => [$b['count'], $a['name']] <=> [$a['count'], $b['name']]);

        return $out;
    }

    public function summary(array $f): array
    {
        $row = $this->query($f)->selectRaw("
            COUNT(*) as total,
            SUM(CASE WHEN participant_category = 'public' THEN 1 ELSE 0 END) as public_count,
            SUM(CASE WHEN participant_category = 'government' THEN 1 ELSE 0 END) as government_count,
            AVG(overall_rating) as avg_rating,
            COUNT(overall_rating) as rated,
            SUM(CASE WHEN support_level IN ('strongly_support','support') THEN 1 ELSE 0 END) as supporters,
            COUNT(support_level) as support_answered,
            SUM(CASE WHEN is_minor = 1 THEN 1 ELSE 0 END) as minors,
            SUM(CASE WHEN channel = 'qr' THEN 1 ELSE 0 END) as qr_count
        ")->toBase()->first();

        $total = (int) $row->total;

        return [
            // Each submission is one participant: there are no participant accounts, so a person who
            // fills in the form twice is counted twice. The two figures are reported separately so the
            // dashboard wording stays accurate.
            'total_participants' => $total,
            'total_submissions' => $total,
            'public' => (int) $row->public_count,
            'government' => (int) $row->government_count,
            'average_overall_rating' => $row->avg_rating !== null ? round((float) $row->avg_rating, 2) : null,
            'rated_count' => (int) $row->rated,
            'supporters' => (int) $row->supporters,
            'supporters_pct' => $row->support_answered ? round(100 * $row->supporters / $row->support_answered, 1) : null,
            'support_answered' => (int) $row->support_answered,
            'institutions' => count($this->offices($f)),
            'minors' => (int) $row->minors,
            'via_qr' => (int) $row->qr_count,
            'via_tablet' => $total - (int) $row->qr_count,
            'today' => $this->query($f)->where('submitted_at', '>=', now()->startOfDay())->count(),
        ];
    }

    /** Counts of a submission column (category, age, language, rating, support), in catalogue order, zeros included. */
    public function columnDistribution(string $column, array $f, array $labels): array
    {
        $counts = $this->query($f)->whereNotNull($column)
            ->select($column.' as k', DB::raw('COUNT(*) as c'))->groupBy($column)->pluck('c', 'k');
        $total = $counts->sum();
        $out = [];
        foreach ($labels as $key => $label) {
            $c = (int) ($counts[$key] ?? 0);
            $out[] = ['key' => (string) $key, 'label' => $label, 'count' => $c, 'pct' => $total ? round(100 * $c / $total, 1) : 0];
        }
        foreach ($counts as $k => $c) {
            if (! array_key_exists($k, $labels)) {
                $out[] = ['key' => (string) $k, 'label' => (string) $k, 'count' => (int) $c, 'pct' => $total ? round(100 * $c / $total, 1) : 0];
            }
        }

        return ['n' => (int) $total, 'items' => $out];
    }

    /**
     * Option counts for a choice question, by key, across questionnaire versions.
     * pct is the share of respondents to the question who picked the option (multi-select totals exceed 100%).
     */
    public function choiceCounts(string $key, array $f, bool $sortByCount = false): array
    {
        $sub = $this->query($f)->select('id');
        $counts = DB::table('feedback_answer_selections')
            ->where('question_key', $key)->whereIn('submission_id', $sub)
            ->select('option_value', DB::raw('COUNT(*) as c'))->groupBy('option_value')->pluck('c', 'option_value');
        $n = DB::table('feedback_answers')->where('question_key', $key)->whereNotNull('answer_value')
            ->whereIn('submission_id', $this->query($f)->select('id'))->count();

        $labels = $this->questionnaires->optionLabels($key);
        $items = [];
        foreach ($labels + array_fill_keys($counts->keys()->all(), null) as $value => $label) {
            $c = (int) ($counts[$value] ?? 0);
            $items[] = ['key' => (string) $value, 'label' => $label ?? (string) $value, 'count' => $c, 'pct' => $n ? round(100 * $c / $n, 1) : 0];
        }
        if ($sortByCount) {
            usort($items, fn ($a, $b) => $b['count'] <=> $a['count']);
        }

        return ['question' => $this->questionnaires->questionText($key), 'n' => $n, 'items' => $items];
    }

    public function ratingStats(string $key, array $f): array
    {
        $dist = $this->choiceCounts($key, $f);
        $avg = DB::table('feedback_answers')->where('question_key', $key)->whereNotNull('answer_numeric')
            ->whereIn('submission_id', $this->query($f)->select('id'))->avg('answer_numeric');

        return $dist + ['average' => $avg !== null ? round((float) $avg, 2) : null];
    }

    /** "Other – please specify" texts for a question (no names attached). */
    public function otherTexts(string $key, array $f, int $limit = 50): array
    {
        return DB::table('feedback_answers')->where('question_key', $key)->whereNotNull('other_text')
            ->whereIn('submission_id', $this->query($f)->select('id'))
            ->orderByDesc('id')->limit($limit)->pluck('other_text')->all();
    }

    public function timeline(array $f): array
    {
        $times = $this->query($f)->orderBy('submitted_at')->pluck('submitted_at');
        if ($times->isEmpty()) {
            return ['granularity' => 'hour', 'items' => []];
        }
        $first = $times->first();
        $last = $times->last();
        $byHour = $first->diffInHours($last) <= 72;
        $fmt = $byHour ? 'Y-m-d H:00' : 'Y-m-d';
        $buckets = [];
        // Continuous axis so quiet periods show as zero instead of disappearing.
        $cursor = $byHour ? $first->copy()->startOfHour() : $first->copy()->startOfDay();
        while ($cursor <= $last) {
            $buckets[$cursor->format($fmt)] = 0;
            $byHour ? $cursor->addHour() : $cursor->addDay();
        }
        foreach ($times as $t) {
            $buckets[$t->format($fmt)] = ($buckets[$t->format($fmt)] ?? 0) + 1;
        }
        $running = 0;
        $items = [];
        foreach ($buckets as $k => $c) {
            $running += $c;
            $items[] = ['bucket' => $k, 'count' => $c, 'cumulative' => $running];
        }

        return ['granularity' => $byHour ? 'hour' : 'day', 'items' => $items];
    }

    public function supportLabels(): array
    {
        return $this->questionnaires->optionLabels(Catalog::KEY_SUPPORT) ?: [
            'strongly_support' => 'Strongly support', 'support' => 'Support', 'neutral' => 'Neutral',
            'oppose' => 'Oppose', 'strongly_oppose' => 'Strongly oppose', 'need_more_information' => 'Need more information',
        ];
    }

    /** Everything the dashboard and analytics pages chart, in one request. */
    public function overview(array $f): array
    {
        return [
            'filters' => $f,
            'summary' => $this->summary($f),
            'category' => $this->columnDistribution('participant_category', $f, Catalog::CATEGORIES),
            'age' => $this->columnDistribution('age_category', $f, Catalog::AGE_CATEGORIES),
            'language' => $this->columnDistribution('preferred_language', $f, Catalog::LANGUAGES),
            'overall_rating' => $this->ratingStats(Catalog::KEY_OVERALL, $f),
            'support' => $this->columnDistribution('support_level', $f, $this->supportLabels()),
            'challenges' => $this->choiceCounts(Catalog::KEY_CHALLENGES, $f, true),
            'initiatives' => $this->choiceCounts(Catalog::KEY_INITIATIVES, $f, true),
            'ai_comfort' => $this->choiceCounts(Catalog::KEY_AI_COMFORT, $f),
            'ai_concerns' => $this->choiceCounts(Catalog::KEY_AI_CONCERNS, $f, true),
            'ratings' => [
                'plan_addresses_problems' => $this->ratingStats('plan_addresses_problems', $f),
                'unified_system_importance' => $this->ratingStats('unified_system_importance', $f),
                'multilingual_importance' => $this->ratingStats('multilingual_importance', $f),
            ],
            'goals_realistic' => $this->choiceCounts('goals_realistic', $f),
            'timeline' => $this->timeline($f),
        ];
    }

    /**
     * Side-by-side metrics for groups of one dimension. Every group carries its sample size (n);
     * differences between groups describe this sample only and do not establish cause.
     */
    public function compare(string $dimension, array $f, int $maxGroups = 12): array
    {
        $groups = match ($dimension) {
            'category' => collect(Catalog::CATEGORIES)->map(fn ($l, $k) => ['key' => $k, 'label' => $l, 'filter' => ['category' => [$k]]]),
            'age' => collect(Catalog::AGE_CATEGORIES)->map(fn ($l, $k) => ['key' => $k, 'label' => $l, 'filter' => ['age' => [$k]]]),
            'language' => collect(Catalog::LANGUAGES)->map(fn ($l, $k) => ['key' => $k, 'label' => $l, 'filter' => ['language' => [$k]]]),
            'office' => collect($this->offices($f))->take($maxGroups)->map(fn ($o) => ['key' => $o['name'], 'label' => $o['name'], 'filter' => ['office' => $o['name']]]),
            default => abort(422, 'Unknown comparison dimension.'),
        };

        $result = [];
        foreach ($groups->values() as $g) {
            $gf = array_merge($f, $g['filter']);
            $s = $this->summary($gf);
            $challenges = $this->choiceCounts(Catalog::KEY_CHALLENGES, $gf, true);
            $concerns = $this->choiceCounts(Catalog::KEY_AI_CONCERNS, $gf, true);
            $initiatives = $this->choiceCounts(Catalog::KEY_INITIATIVES, $gf, true);
            $comfort = $this->choiceCounts(Catalog::KEY_AI_COMFORT, $gf);
            $concernedShare = collect($comfort['items'])->whereIn('key', ['privacy_accuracy_concerns', 'prefer_no_ai'])->sum('count');
            $result[] = [
                'key' => $g['key'],
                'label' => $g['label'],
                'n' => $s['total_submissions'],
                'average_overall_rating' => $s['average_overall_rating'],
                'supporters_pct' => $s['supporters_pct'],
                'support' => $this->columnDistribution('support_level', $gf, $this->supportLabels())['items'],
                'ai_comfort' => $comfort['items'],
                'ai_hesitant_pct' => $comfort['n'] ? round(100 * $concernedShare / $comfort['n'], 1) : null,
                'ai_comfort_n' => $comfort['n'],
                'top_challenges' => array_slice(array_filter($challenges['items'], fn ($i) => $i['count'] > 0), 0, 5),
                'challenges' => $challenges,
                'top_initiatives' => array_slice(array_filter($initiatives['items'], fn ($i) => $i['count'] > 0), 0, 5),
                'top_ai_concerns' => array_slice(array_filter($concerns['items'], fn ($i) => $i['count'] > 0), 0, 5),
                'ratings' => [
                    'plan_addresses_problems' => $this->ratingStats('plan_addresses_problems', $gf)['average'],
                    'unified_system_importance' => $this->ratingStats('unified_system_importance', $gf)['average'],
                    'multilingual_importance' => $this->ratingStats('multilingual_importance', $gf)['average'],
                ],
            ];
        }

        return ['dimension' => $dimension, 'groups' => $result, 'small_sample_threshold' => 10];
    }

    /** Lightweight fingerprint the dashboard polls; full analytics are re-fetched only when it changes. */
    public function pulse(): array
    {
        $row = FeedbackSubmission::query()->selectRaw('COUNT(*) as c, MAX(id) as m')->toBase()->first();

        return ['count' => (int) $row->c, 'last_id' => (int) $row->m];
    }
}
