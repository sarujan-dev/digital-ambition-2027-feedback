<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FeedbackSubmission;
use App\Models\Question;
use App\Services\AnalyticsService;
use App\Support\Catalog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AnalyticsController extends Controller
{
    public function __construct(private AnalyticsService $analytics) {}

    public function pulse(): JsonResponse
    {
        return response()->json($this->analytics->pulse());
    }

    public function overview(Request $request): JsonResponse
    {
        $f = AnalyticsService::filtersFrom($request->query());
        $data = $this->analytics->overview($f);
        $data['recent'] = $this->analytics->query($f)->with('tablet:id,device_code')->latest('submitted_at')->limit(8)->get()
            ->map(fn (FeedbackSubmission $s) => [
                'id' => $s->id,
                'reference_number' => $s->reference_number,
                'participant_category' => $s->participant_category,
                'age_category' => $s->age_category,
                'overall_rating' => $s->overall_rating,
                'support_level' => $s->support_level,
                'tablet' => $s->tablet?->device_code,
                'channel' => $s->channel,
                'submitted_at' => $s->submitted_at,
            ]);
        $data['pulse'] = $this->analytics->pulse();

        return response()->json($data);
    }

    public function compare(Request $request): JsonResponse
    {
        $dimension = (string) $request->query('dimension', 'category');
        abort_unless(in_array($dimension, ['category', 'age', 'language', 'office'], true), 422, 'Unknown dimension');

        return response()->json($this->analytics->compare($dimension, AnalyticsService::filtersFrom($request->query()), 20));
    }

    public function offices(Request $request): JsonResponse
    {
        return response()->json(['offices' => $this->analytics->offices(AnalyticsService::filtersFrom($request->query()))]);
    }

    /** Distribution of any choice/rating question by key (question explorer). */
    public function question(Request $request, string $key): JsonResponse
    {
        $q = Question::where('question_key', $key)->latest('id')->firstOrFail();
        $f = AnalyticsService::filtersFrom($request->query());
        abort_if(in_array($q->question_type, Question::TEXT_TYPES, true), 422, 'Use written feedback for text questions.');
        $data = $q->question_type === 'rating' ? $this->analytics->ratingStats($key, $f) : $this->analytics->choiceCounts($key, $f, $q->question_type === 'multiple');

        return response()->json($data + [
            'type' => $q->question_type,
            'other_texts' => $this->analytics->otherTexts($key, $f),
        ]);
    }

    /** Choice/rating questions that can be explored, across all versions. */
    public function questionList(): JsonResponse
    {
        $rows = Question::query()
            ->join('questionnaire_versions as v', 'v.id', '=', 'questions.questionnaire_version_id')
            ->whereIn('question_type', Question::CHOICE_TYPES)
            ->orderByDesc('v.version_number')->orderBy('questions.display_order')
            ->get(['questions.question_key', 'questions.question_text', 'questions.question_type'])
            ->unique('question_key')->values();

        return response()->json(['questions' => $rows]);
    }

    public function meta(): JsonResponse
    {
        return response()->json([
            'categories' => Catalog::CATEGORIES,
            'ages' => Catalog::AGE_CATEGORIES,
            'languages' => Catalog::LANGUAGES,
            'support' => $this->analytics->supportLabels(),
            'written' => Catalog::WRITTEN_KEYS,
        ]);
    }
}
