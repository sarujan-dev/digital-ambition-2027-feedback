<?php

namespace App\Support;

/** Fixed participant-profile vocabularies shared by validation, analytics and exports. */
final class Catalog
{
    public const CATEGORIES = [
        'public' => 'Public / General Public',
        'government' => 'Government Institution',
    ];

    public const AGE_CATEGORIES = [
        'under_7' => 'Under 7',
        '7_13' => '7–13',
        '14_20' => '14–20',
        '21_30' => '21–30',
        '31_40' => '31–40',
        '41_50' => '41–50',
        '51_60' => '51–60',
        'above_60' => 'Above 60',
    ];

    /** Age bands that are entirely under 18. */
    public const MINOR_AGE_CATEGORIES = ['under_7', '7_13'];

    /** Age bands that straddle 18: the participant is asked whether they are under 18. */
    public const MIXED_AGE_CATEGORIES = ['14_20'];

    public const LANGUAGES = [
        'en' => 'English',
        'ta' => 'Tamil',
        'si' => 'Sinhala',
    ];

    public const SUPPORT_POSITIVE = ['strongly_support', 'support'];

    /** Questions the built-in dashboards chart. They are looked up by key across all questionnaire versions. */
    public const KEY_CHALLENGES = 'challenges';
    public const KEY_INITIATIVES = 'initiatives';
    public const KEY_AI_COMFORT = 'ai_comfort';
    public const KEY_AI_CONCERNS = 'ai_concerns';
    public const KEY_OVERALL = 'overall_rating';
    public const KEY_SUPPORT = 'support_level';

    public const WRITTEN_KEYS = [
        'missing_feature' => 'Missing features or services',
        'digitise_first' => 'Processes to digitise first',
        'implementation_risks' => 'Implementation risks',
        'main_recommendation' => 'Main recommendations',
        'additional_comments' => 'Additional comments',
    ];

    public static function label(array $map, ?string $key): string
    {
        return $key === null ? '' : ($map[$key] ?? $key);
    }
}
