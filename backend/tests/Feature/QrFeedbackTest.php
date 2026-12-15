<?php

namespace Tests\Feature;

use App\Models\FeedbackSubmission;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\BuildsFeedback;
use Tests\TestCase;

class QrFeedbackTest extends TestCase
{
    use BuildsFeedback, RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedQuestionnaire();
    }

    /** Switches QR collection on as an organiser and returns the token embedded in the QR link. */
    private function enableQr(): string
    {
        $res = $this->actingAs($this->admin())->putJson('/api/admin/qr', ['enabled' => true])->assertOk();
        auth()->guard('web')->logout();
        $this->assertTrue($res->json('enabled'));
        $this->assertMatchesRegularExpression('#/q/[A-Za-z0-9]{32}$#', $res->json('url'));

        return substr($res->json('url'), -32);
    }

    private function qr(string $token)
    {
        return $this->flushHeaders()->withHeaders(['X-QR-Token' => $token]);
    }

    public function test_qr_is_off_by_default_and_admin_only(): void
    {
        $this->getJson('/api/admin/qr')->assertStatus(401);
        $this->putJson('/api/admin/qr', ['enabled' => true])->assertStatus(401);

        $this->actingAs($this->admin())->getJson('/api/admin/qr')
            ->assertOk()->assertJson(['enabled' => false, 'url' => null, 'submissions' => 0]);
    }

    public function test_phone_with_valid_qr_can_load_questionnaire_and_submit(): void
    {
        $token = $this->enableQr();

        $this->qr($token)->getJson('/api/public/qr')->assertJson(['status' => 'ready']);
        $this->qr($token)->getJson('/api/public/questionnaire')->assertOk()->assertJsonPath('questionnaire.version_number', 1);

        $res = $this->qr($token)->postJson('/api/public/submissions', $this->payload())->assertCreated();
        $s = FeedbackSubmission::where('reference_number', $res->json('reference_number'))->firstOrFail();
        $this->assertSame('qr', $s->channel);
        $this->assertNull($s->tablet_device_id);
        $this->assertSame('Kavitha Rajan', $s->full_name);
    }

    public function test_same_phone_may_submit_several_responses_and_retries_do_not_duplicate(): void
    {
        $token = $this->enableQr();
        $first = $this->payload();

        $a = $this->qr($token)->postJson('/api/public/submissions', $first)->assertCreated()->json('reference_number');
        $retry = $this->qr($token)->postJson('/api/public/submissions', $first)->assertOk();
        $this->assertSame($a, $retry->json('reference_number'));
        $this->assertTrue($retry->json('duplicate'));

        $this->qr($token)->postJson('/api/public/submissions', $this->payload())->assertCreated();
        $this->assertSame(2, FeedbackSubmission::where('channel', 'qr')->count());
    }

    public function test_disabled_or_replaced_qr_is_refused(): void
    {
        $token = $this->enableQr();

        $this->actingAs($this->admin())->putJson('/api/admin/qr', ['enabled' => false])->assertOk()->assertJson(['enabled' => false]);
        auth()->guard('web')->logout();
        $this->qr($token)->getJson('/api/public/qr')->assertJson(['status' => 'qr_disabled']);
        $this->qr($token)->postJson('/api/public/submissions', $this->payload())->assertStatus(403)->assertJson(['code' => 'qr_disabled']);

        $this->actingAs($this->admin())->putJson('/api/admin/qr', ['enabled' => true])->assertOk();
        $new = $this->actingAs($this->admin())->postJson('/api/admin/qr/regenerate')->assertOk()->json('url');
        auth()->guard('web')->logout();
        $this->assertStringNotContainsString($token, $new);

        $this->qr($token)->getJson('/api/public/qr')->assertJson(['status' => 'qr_invalid']);
        $this->qr($token)->getJson('/api/public/questionnaire')->assertStatus(401)->assertJson(['code' => 'qr_invalid']);
        $this->qr(substr($new, -32))->postJson('/api/public/submissions', $this->payload())->assertCreated();
        $this->qr('made-up-token')->getJson('/api/public/qr')->assertJson(['status' => 'qr_invalid']);

        $this->assertSame(0, FeedbackSubmission::where('channel', 'qr')->whereNull('reference_number')->count());
        $this->assertSame(1, FeedbackSubmission::count());
    }

    public function test_closed_collection_also_applies_to_qr(): void
    {
        $token = $this->enableQr();
        Setting::put('submissions_open', false);

        $this->qr($token)->getJson('/api/public/qr')->assertJson(['status' => 'closed']);
        $this->qr($token)->postJson('/api/public/submissions', $this->payload())->assertStatus(403)->assertJson(['code' => 'closed']);
    }

    public function test_tablets_are_unaffected_and_channels_are_reported_separately(): void
    {
        [, $device] = $this->pairedTablet();
        $token = $this->enableQr();

        $this->flushHeaders()->submit($device, $this->payload())->assertCreated();
        $this->qr($token)->postJson('/api/public/submissions', $this->payload(['participant' => ['participant_category' => 'government', 'government_office' => 'Zonal Education Office']]))->assertCreated();

        // A tablet keeps working with QR switched off, and its submissions stay "tablet".
        $this->actingAs($this->admin())->putJson('/api/admin/qr', ['enabled' => false])->assertOk();
        auth()->guard('web')->logout();
        $this->flushHeaders()->submit($device, $this->payload())->assertCreated();
        $this->assertSame(2, FeedbackSubmission::where('channel', 'tablet')->whereNotNull('tablet_device_id')->count());

        $admin = $this->actingAs($this->admin());
        $admin->getJson('/api/admin/analytics')->assertOk()
            ->assertJsonPath('summary.via_qr', 1)->assertJsonPath('summary.via_tablet', 2);
        $admin->getJson('/api/admin/submissions?channel=qr')->assertOk()
            ->assertJsonPath('total', 1)->assertJsonPath('data.0.channel', 'qr')->assertJsonPath('data.0.tablet', null);
        $admin->getJson('/api/admin/submissions?channel=tablet')->assertOk()->assertJsonPath('total', 2);

        $csv = $admin->get('/api/admin/exports/submissions.csv?channel=qr')->assertOk()->streamedContent();
        $this->assertStringContainsString('Source', $csv);
        $this->assertStringContainsString('QR code (own phone)', $csv);
        $this->assertStringNotContainsString('Event tablet', $csv);
    }

    public function test_qr_submission_cannot_reuse_a_tablet_submission_id(): void
    {
        [, $device] = $this->pairedTablet();
        $token = $this->enableQr();
        $payload = $this->payload();

        $this->flushHeaders()->submit($device, $payload)->assertCreated();
        $this->qr($token)->postJson('/api/public/submissions', $payload)->assertStatus(422);
        $this->assertSame(1, FeedbackSubmission::count());
    }
}
