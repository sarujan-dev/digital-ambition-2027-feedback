<?php

namespace Tests\Feature\Concerns;

use App\Models\Admin;
use App\Models\QuestionnaireVersion;
use App\Models\TabletDevice;
use App\Services\QuestionnaireService;
use Illuminate\Support\Str;

trait BuildsFeedback
{
    protected function seedQuestionnaire(): QuestionnaireVersion
    {
        return app(QuestionnaireService::class)->importFromFile(resource_path('questionnaire/questionnaire.json'));
    }

    /** Creates a tablet and pairs it through the public API, as an organiser would. Returns [tablet, token]. */
    protected function pairedTablet(string $code = 'TAB-01'): array
    {
        $admin = $this->admin();
        $res = $this->actingAs($admin)->postJson('/api/admin/tablets', ['device_code' => $code, 'device_name' => "Tablet {$code}"])->assertCreated();
        $pairing = $res->json('pairing_code.code');
        auth()->guard('web')->logout();
        $token = $this->postJson('/api/public/device/pair', ['pairing_code' => $pairing])->assertOk()->json('device_token');

        return [TabletDevice::where('device_code', $code)->first(), $token];
    }

    protected function admin(): Admin
    {
        return Admin::first() ?? Admin::create(['name' => 'Test Organiser', 'email' => 'organiser@example.test', 'password' => 'correct-horse-42']);
    }

    protected function payload(array $overrides = []): array
    {
        $base = [
            'client_submission_id' => (string) Str::uuid(),
            'questionnaire_version_id' => QuestionnaireVersion::active()->id,
            'participant' => [
                'full_name' => '  Kavitha   Rajan ',
                'participant_category' => 'public',
                'government_office' => null,
                'age_category' => '31_40',
                'preferred_language' => 'ta',
            ],
            'consent' => ['participant' => true, 'consent_text_version' => '2026-12-v1'],
            'answers' => [
                'plan_addresses_problems' => ['value' => 4],
                'challenges' => ['value' => ['paper_processes', 'other'], 'other_text' => 'Slow land registry'],
                'initiatives' => ['value' => ['online_certificates', 'multilingual_services']],
                'unified_system_importance' => ['value' => 5],
                'multilingual_importance' => ['value' => 5],
                'goals_realistic' => ['value' => 'mostly'],
                'ai_comfort' => ['value' => 'human_final_decisions'],
                'ai_concerns' => ['value' => ['personal_data_privacy', 'language_accuracy']],
                'missing_feature' => ['value' => 'காணி பதிவு சேவைகள் இணையவழியில் வேண்டும்'],
                'digitise_first' => ['value' => 'Birth certificate requests'],
                'implementation_risks' => ['value' => ''],
                'main_recommendation' => ['value' => "Train staff first.\nThen launch services."],
                'overall_rating' => ['value' => 4],
                'support_level' => ['value' => 'strongly_support'],
                'additional_comments' => ['value' => null],
            ],
        ];

        return array_replace_recursive($base, $overrides);
    }

    protected function submit(string $token, array $payload)
    {
        return $this->withHeaders(['X-Device-Token' => $token])->postJson('/api/public/submissions', $payload);
    }
}
