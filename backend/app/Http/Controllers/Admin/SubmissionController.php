<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\FeedbackSubmission;
use App\Services\AnalyticsService;
use App\Services\ReportService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class SubmissionController extends Controller
{
    public function __construct(private AnalyticsService $analytics) {}

    public function index(Request $request): JsonResponse
    {
        $f = AnalyticsService::filtersFrom($request->query());
        $q = $this->analytics->query($f)->with('tablet:id,device_code,device_name');

        $search = trim((string) $request->query('search', ''));
        if ($search !== '') {
            $like = '%'.str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], mb_substr($search, 0, 100)).'%';
            $q->where(fn ($w) => $w->where('full_name', 'like', $like)
                ->orWhere('reference_number', 'like', $like)
                ->orWhere('government_office', 'like', $like));
        }
        $request->query('sort') === 'oldest' ? $q->oldest('submitted_at')->oldest('id') : $q->latest('submitted_at')->latest('id');
        $perPage = min(100, max(10, (int) $request->query('per_page', 25)));

        $page = $q->paginate($perPage)->through(fn (FeedbackSubmission $s) => [
            'id' => $s->id,
            'reference_number' => $s->reference_number,
            'full_name' => $s->full_name,
            'participant_category' => $s->participant_category,
            'government_office' => $s->government_office,
            'age_category' => $s->age_category,
            'preferred_language' => $s->preferred_language,
            'overall_rating' => $s->overall_rating,
            'support_level' => $s->support_level,
            'is_minor' => $s->is_minor,
            'submitted_at' => $s->submitted_at,
            'tablet' => $s->tablet ? ['code' => $s->tablet->device_code, 'name' => $s->tablet->device_name] : null,
            'channel' => $s->channel,
        ]);

        return response()->json($page);
    }

    public function lookup(Request $request): JsonResponse
    {
        $ref = strtoupper(trim((string) $request->query('reference', '')));
        $s = FeedbackSubmission::where('reference_number', $ref)->first();

        return $s ? response()->json(['id' => $s->id]) : response()->json(['message' => 'No submission with that reference.'], 404);
    }

    public function show(FeedbackSubmission $submission): JsonResponse
    {
        $submission->load(['answers' => fn ($q) => $q->orderBy('id'), 'tablet', 'version', 'consents']);
        $prev = FeedbackSubmission::where('id', '<', $submission->id)->max('id');
        $next = FeedbackSubmission::where('id', '>', $submission->id)->min('id');

        return response()->json([
            'submission' => [
                'id' => $submission->id,
                'reference_number' => $submission->reference_number,
                'full_name' => $submission->full_name,
                'participant_category' => $submission->participant_category,
                'government_office' => $submission->government_office,
                'age_category' => $submission->age_category,
                'preferred_language' => $submission->preferred_language,
                'is_minor' => $submission->is_minor,
                'overall_rating' => $submission->overall_rating,
                'support_level' => $submission->support_level,
                'consent_status' => $submission->consent_status,
                'submitted_at' => $submission->submitted_at,
                'questionnaire_version' => $submission->version?->version_number,
                'tablet' => $submission->tablet ? ['code' => $submission->tablet->device_code, 'name' => $submission->tablet->device_name] : null,
                'channel' => $submission->channel,
                'consents' => $submission->consents->map->only(['consent_type', 'consent_text_version', 'consent_given', 'created_at']),
                'answers' => $submission->answers->map(fn ($a) => [
                    'question_key' => $a->question_key,
                    'question_text' => $a->question_text_snapshot,
                    'type' => $a->answer_type,
                    'value' => $a->answer_value !== null ? json_decode($a->answer_value, true) : null,
                    'display' => $a->answer_display_snapshot,
                    'options' => $a->options_snapshot,
                    'other_text' => $a->other_text,
                    'numeric' => $a->answer_numeric,
                ]),
            ],
            'prev_id' => $prev,
            'next_id' => $next,
        ]);
    }

    public function pdf(FeedbackSubmission $submission, ReportService $reports): Response
    {
        return $reports->submissionPdf($submission);
    }
}
