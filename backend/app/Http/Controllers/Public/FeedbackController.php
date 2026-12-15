<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Services\QuestionnaireService;
use App\Services\SubmissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FeedbackController extends Controller
{
    public function questionnaire(QuestionnaireService $service): JsonResponse
    {
        return response()->json([
            'questionnaire' => $service->presentPublic($service->activeOrFail()),
            'settings' => $this->publicSettings(),
        ]);
    }

    public function submit(Request $request, SubmissionService $service): JsonResponse
    {
        if (! Setting::get('submissions_open')) {
            return response()->json(['code' => 'closed', 'message' => 'Feedback collection is currently closed.'], 403);
        }

        ['submission' => $s, 'duplicate' => $duplicate] = $service->submit($request->all(), $request->attributes->get('tablet'), (string) $request->attributes->get('channel', 'tablet'));

        // Only the reference is returned: no personal data is echoed back to the device.
        return response()->json([
            'reference_number' => $s->reference_number,
            'submitted_at' => $s->submitted_at->toIso8601String(),
            'duplicate' => $duplicate,
        ], $duplicate ? 200 : 201);
    }

    private function publicSettings(): array
    {
        $s = Setting::allValues();

        return [
            'submissions_open' => (bool) $s['submissions_open'],
            'minor_policy' => $s['minor_policy'],
            'consent_text_version' => $s['consent_text_version'],
            'success_auto_reset_seconds' => (int) $s['success_auto_reset_seconds'],
            'idle_reset_minutes' => (int) $s['idle_reset_minutes'],
        ];
    }
}
