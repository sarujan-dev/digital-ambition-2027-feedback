<?php

namespace Tests\Feature;

use App\Models\ConsentRecord;
use App\Models\FeedbackAnswer;
use App\Models\FeedbackSubmission;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\BuildsFeedback;
use Tests\TestCase;

class AudienceSubmissionTest extends TestCase
{
    use BuildsFeedback, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedQuestionnaire();
    }

    public function test_unpaired_tablet_cannot_load_questionnaire_or_submit(): void
    {
        $this->getJson('/api/public/device')->assertJson(['status' => 'not_registered']);
        $this->getJson('/api/public/questionnaire')->assertStatus(401)->assertJson(['code' => 'device_not_registered']);
        $this->withHeaders(['X-Device-Token' => str_repeat('x', 64)])->postJson('/api/public/submissions', [])->assertStatus(401);
    }

    public function test_paired_tablet_gets_trilingual_questionnaire(): void
    {
        [, $token] = $this->pairedTablet();
        $res = $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/questionnaire')->assertOk();
        $this->assertCount(5, $res->json('questionnaire.sections'));
        $q1 = $res->json('questionnaire.sections.0.questions.0');
        $this->assertSame('plan_addresses_problems', $q1['key']);
        $this->assertNotEmpty($q1['text']['ta']);
        $this->assertNotEmpty($q1['text']['si']);
        $this->assertSame(15, collect($res->json('questionnaire.sections'))->sum(fn ($s) => count($s['questions'])));
    }

    public function test_public_participant_submission_is_stored_transactionally(): void
    {
        [$tablet, $token] = $this->pairedTablet();
        $res = $this->submit($token, $this->payload())->assertCreated();

        $ref = $res->json('reference_number');
        $this->assertMatchesRegularExpression('/^DA27-[A-Z2-9]{3}-[A-Z2-9]{3}$/', $ref);
        $this->assertArrayNotHasKey('full_name', $res->json()); // no personal data echoed back

        $s = FeedbackSubmission::where('reference_number', $ref)->firstOrFail();
        $this->assertSame('Kavitha Rajan', $s->full_name); // trimmed + whitespace collapsed
        $this->assertNull($s->government_office);
        $this->assertSame($tablet->id, $s->tablet_device_id);
        $this->assertSame(4, $s->overall_rating);
        $this->assertSame('strongly_support', $s->support_level);
        $this->assertSame(15, $s->answers()->count());
        $this->assertSame(1, ConsentRecord::where('submission_id', $s->id)->count());

        $challenges = FeedbackAnswer::where('submission_id', $s->id)->where('question_key', 'challenges')->first();
        $this->assertSame('Slow land registry', $challenges->other_text);
        $this->assertStringContainsString('Paper-based processes', $challenges->answer_display_snapshot);
        $this->assertSame(2, $challenges->selections()->count());

        $written = FeedbackAnswer::where('submission_id', $s->id)->where('question_key', 'main_recommendation')->first();
        $this->assertSame("Train staff first.\nThen launch services.", $written->answer_text); // preserved verbatim
        $tamil = FeedbackAnswer::where('submission_id', $s->id)->where('question_key', 'missing_feature')->first();
        $this->assertSame('காணி பதிவு சேவைகள் இணையவழியில் வேண்டும்', $tamil->answer_text);
    }

    public function test_government_participant_requires_office_and_public_clears_it(): void
    {
        [, $token] = $this->pairedTablet();
        $this->submit($token, $this->payload(['participant' => ['participant_category' => 'government', 'government_office' => '']]))
            ->assertStatus(422)->assertJsonValidationErrors('participant.government_office');

        $ok = $this->submit($token, $this->payload(['participant' => ['participant_category' => 'government', 'government_office' => 'Zonal Education Office, Trincomalee']]))->assertCreated();
        $this->assertSame('Zonal Education Office, Trincomalee', FeedbackSubmission::where('reference_number', $ok->json('reference_number'))->value('government_office'));

        // A public participant's stray office value is discarded server-side.
        $pub = $this->submit($token, $this->payload(['participant' => ['participant_category' => 'public', 'government_office' => 'Leftover']]))->assertCreated();
        $this->assertNull(FeedbackSubmission::where('reference_number', $pub->json('reference_number'))->value('government_office'));
    }

    public function test_every_age_category_and_language_is_accepted(): void
    {
        [, $token] = $this->pairedTablet();
        foreach (['under_7', '7_13', '14_20', '21_30', '31_40', '41_50', '51_60', 'above_60'] as $i => $age) {
            $lang = ['en', 'ta', 'si'][$i % 3];
            $extra = ['participant' => ['age_category' => $age, 'preferred_language' => $lang, 'under_18' => $age === '14_20' ? false : null]];
            if (in_array($age, ['under_7', '7_13'], true)) {
                $extra['consent'] = ['guardian' => true];
            }
            $this->submit($token, $this->payload($extra))->assertCreated();
        }
        $this->assertSame(8, FeedbackSubmission::count());
        $this->assertSame(2, FeedbackSubmission::where('is_minor', true)->count());
    }

    public function test_minors_need_guardian_consent_and_policy_can_block_them(): void
    {
        [, $token] = $this->pairedTablet();
        $this->submit($token, $this->payload(['participant' => ['age_category' => '7_13']]))
            ->assertStatus(422)->assertJsonValidationErrors('consent.guardian');
        $this->submit($token, $this->payload(['participant' => ['age_category' => '14_20']]))
            ->assertStatus(422)->assertJsonValidationErrors('participant.under_18');
        $res = $this->submit($token, $this->payload(['participant' => ['age_category' => '14_20', 'under_18' => true], 'consent' => ['guardian' => true]]))->assertCreated();
        $s = FeedbackSubmission::where('reference_number', $res->json('reference_number'))->first();
        $this->assertTrue($s->is_minor);
        $this->assertSame(['guardian', 'participant'], $s->consents()->orderBy('consent_type')->pluck('consent_type')->all());

        Setting::put('minor_policy', 'not_permitted');
        $blocked = $this->submit($token, $this->payload(['participant' => ['age_category' => '7_13'], 'consent' => ['guardian' => true]]))->assertStatus(422);
        $this->assertSame('minors_not_permitted', $blocked->json('errors')['participant.age_category'][0]);
    }

    public function test_server_validation_rejects_bad_answers(): void
    {
        [, $token] = $this->pairedTablet();
        $this->submit($token, $this->payload(['answers' => ['overall_rating' => ['value' => 9]]]))->assertJsonValidationErrors('answers.overall_rating');
        $this->submit($token, $this->payload(['answers' => ['challenges' => ['value' => ['not_an_option']]]]))->assertJsonValidationErrors('answers.challenges');
        $this->submit($token, $this->payload(['answers' => ['support_level' => ['value' => null]]]))->assertJsonValidationErrors('answers.support_level');
        $this->submit($token, $this->payload(['consent' => ['participant' => false]]))->assertJsonValidationErrors('consent.participant');
        $this->submit($token, $this->payload(['participant' => ['full_name' => '   ']]))->assertJsonValidationErrors('participant.full_name');
        $this->submit($token, $this->payload(['participant' => ['full_name' => str_repeat('அ', 151)]]))->assertJsonValidationErrors('participant.full_name');
        $this->submit($token, $this->payload(['participant' => ['full_name' => '<script>x</script>']]))->assertJsonValidationErrors('participant.full_name');
        $this->assertSame(0, FeedbackSubmission::count());
        // Unicode names in all three scripts are accepted.
        foreach (['සුනිල් පෙරේරා', 'கவிதா ராஜன்', "Mary-Anne O'Neil"] as $name) {
            $this->submit($token, $this->payload(['participant' => ['full_name' => $name]]))->assertCreated();
        }
    }

    public function test_retry_with_same_idempotency_key_does_not_duplicate(): void
    {
        [, $token] = $this->pairedTablet();
        $payload = $this->payload();
        $first = $this->submit($token, $payload)->assertCreated();
        $second = $this->submit($token, $payload)->assertOk()->assertJson(['duplicate' => true]);
        $this->assertSame($first->json('reference_number'), $second->json('reference_number'));
        $this->assertSame(1, FeedbackSubmission::count());

        // Another tablet cannot reuse (or discover) that submission via its key.
        [, $other] = $this->pairedTablet('TAB-02');
        $this->submit($other, $payload)->assertStatus(422);
    }

    public function test_two_tablets_submit_independently(): void
    {
        [$t1, $k1] = $this->pairedTablet('TAB-01');
        [$t2, $k2] = $this->pairedTablet('TAB-02');
        $a = $this->submit($k1, $this->payload(['participant' => ['full_name' => 'Participant One']]))->assertCreated();
        $b = $this->submit($k2, $this->payload(['participant' => ['full_name' => 'Participant Two']]))->assertCreated();
        $this->assertNotSame($a->json('reference_number'), $b->json('reference_number'));
        $this->assertSame($t1->id, FeedbackSubmission::where('full_name', 'Participant One')->value('tablet_device_id'));
        $this->assertSame($t2->id, FeedbackSubmission::where('full_name', 'Participant Two')->value('tablet_device_id'));
        $this->assertSame(30, FeedbackAnswer::count());
    }

    public function test_disabled_tablet_and_closed_portal_are_refused(): void
    {
        [$tablet, $token] = $this->pairedTablet();
        $tablet->update(['active' => false]);
        $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/device')->assertJson(['status' => 'disabled']);
        $this->submit($token, $this->payload())->assertStatus(403)->assertJson(['code' => 'device_disabled']);

        $tablet->update(['active' => true]);
        Setting::put('submissions_open', false);
        $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/device')->assertJson(['status' => 'closed']);
        $this->submit($token, $this->payload())->assertStatus(403)->assertJson(['code' => 'closed']);
    }

    public function test_pairing_code_is_single_use_and_repairing_revokes_old_token(): void
    {
        $this->actingAs($this->admin());
        $res = $this->postJson('/api/admin/tablets', ['device_code' => 'TAB-09', 'device_name' => 'Tablet 09'])->assertCreated();
        $code = $res->json('pairing_code.code');
        $id = $res->json('tablet.id');
        $token = $this->postJson('/api/public/device/pair', ['pairing_code' => strtolower($code)])->assertOk()->json('device_token');
        $this->postJson('/api/public/device/pair', ['pairing_code' => $code])->assertStatus(422);

        $this->postJson("/api/admin/tablets/{$id}/pairing-code")->assertOk();
        $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/questionnaire')->assertStatus(401);
    }

    public function test_audience_api_sets_no_cookies(): void
    {
        [, $token] = $this->pairedTablet();
        $res = $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/questionnaire');
        $this->assertEmpty($res->headers->getCookies());
        $this->assertSame('nosniff', $res->headers->get('X-Content-Type-Options'));
    }
}
