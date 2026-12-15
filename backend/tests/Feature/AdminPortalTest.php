<?php

namespace Tests\Feature;

use App\Models\FeedbackAnswer;
use App\Models\FeedbackSubmission;
use App\Models\Question;
use App\Models\QuestionnaireVersion;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Feature\Concerns\BuildsFeedback;
use Tests\TestCase;

class AdminPortalTest extends TestCase
{
    use BuildsFeedback, RefreshDatabase;

    private string $token;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seedQuestionnaire();
        [, $this->token] = $this->pairedTablet();
    }

    private function seedSubmissions(): void
    {
        $this->submit($this->token, $this->payload())->assertCreated(); // public, 31_40, ta, rating 4, strongly_support
        $this->submit($this->token, $this->payload([
            'participant' => ['full_name' => 'Officer A', 'participant_category' => 'government', 'government_office' => 'Divisional Secretariat, Batticaloa', 'age_category' => '41_50', 'preferred_language' => 'en'],
            'answers' => ['overall_rating' => ['value' => 2], 'support_level' => ['value' => 'neutral'], 'challenges' => ['value' => ['poor_communication', 'paper_processes']], 'ai_comfort' => ['value' => 'privacy_accuracy_concerns']],
        ]))->assertCreated();
        $this->submit($this->token, $this->payload([
            'participant' => ['full_name' => 'Officer B', 'participant_category' => 'government', 'government_office' => 'divisional secretariat  batticaloa', 'age_category' => '41_50', 'preferred_language' => 'si'],
            'answers' => ['overall_rating' => ['value' => 5], 'support_level' => ['value' => 'support'], 'challenges' => ['value' => ['staff_digital_skills']]],
        ]))->assertCreated();
    }

    public function test_admin_routes_require_login(): void
    {
        foreach (['/api/admin/me', '/api/admin/analytics', '/api/admin/submissions', '/api/admin/submissions/1', '/api/admin/exports/submissions.csv',
            '/api/admin/reports/overall.pdf', '/api/admin/tablets', '/api/admin/questionnaire', '/api/admin/written-feedback', '/api/admin/settings'] as $url) {
            $this->getJson($url)->assertStatus(401);
        }
    }

    public function test_login_logout_and_rate_limit(): void
    {
        $this->admin();
        $this->postJson('/api/admin/login', ['email' => 'organiser@example.test', 'password' => 'wrong-password-1'])->assertStatus(422);
        $this->postJson('/api/admin/login', ['email' => 'organiser@example.test', 'password' => 'correct-horse-42'])->assertOk()->assertJsonPath('admin.email', 'organiser@example.test');
        $this->getJson('/api/admin/me')->assertOk();
        $this->postJson('/api/admin/logout')->assertOk();
        $this->getJson('/api/admin/me')->assertStatus(401);

        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/admin/login', ['email' => 'organiser@example.test', 'password' => 'nope-nope-1']);
        }
        $this->postJson('/api/admin/login', ['email' => 'organiser@example.test', 'password' => 'correct-horse-42'])->assertStatus(429);
    }

    public function test_password_change(): void
    {
        $this->actingAs($this->admin());
        $this->putJson('/api/admin/password', ['current_password' => 'bad', 'password' => 'new-password-99', 'password_confirmation' => 'new-password-99'])->assertStatus(422);
        $this->putJson('/api/admin/password', ['current_password' => 'correct-horse-42', 'password' => 'short', 'password_confirmation' => 'short'])->assertStatus(422);
        $this->putJson('/api/admin/password', ['current_password' => 'correct-horse-42', 'password' => 'new-password-99', 'password_confirmation' => 'new-password-99'])->assertOk();
        $this->assertTrue(\Hash::check('new-password-99', $this->admin()->fresh()->password));
    }

    public function test_analytics_match_database_records(): void
    {
        $this->seedSubmissions();
        $this->actingAs($this->admin());
        $res = $this->getJson('/api/admin/analytics')->assertOk();

        $this->assertSame(3, $res->json('summary.total_submissions'));
        $this->assertSame(1, $res->json('summary.public'));
        $this->assertSame(2, $res->json('summary.government'));
        $this->assertEquals(round((4 + 2 + 5) / 3, 2), $res->json('summary.average_overall_rating'));
        $this->assertSame(2, $res->json('summary.supporters'));
        $this->assertSame(1, $res->json('summary.institutions')); // two spellings grouped as one office

        $challenges = collect($res->json('challenges.items'))->keyBy('key');
        $this->assertSame(2, $challenges['paper_processes']['count']);
        $this->assertSame(1, $challenges['poor_communication']['count']);
        $this->assertSame(3, $res->json('challenges.n'));
        $this->assertSame(
            \DB::table('feedback_answer_selections')->where('question_key', 'challenges')->where('option_value', 'paper_processes')->count(),
            $challenges['paper_processes']['count']
        );
        $ages = collect($res->json('age.items'))->keyBy('key');
        $this->assertSame(2, $ages['41_50']['count']);
        $this->assertSame(0, $ages['under_7']['count']);

        // Filters
        $gov = $this->getJson('/api/admin/analytics?category=government')->assertOk();
        $this->assertSame(2, $gov->json('summary.total_submissions'));
        $office = $this->getJson('/api/admin/analytics?office='.urlencode('Divisional Secretariat, Batticaloa'))->assertOk();
        $this->assertSame(2, $office->json('summary.total_submissions'));
        $this->assertSame(1, $this->getJson('/api/admin/analytics?language=si')->json('summary.total_submissions'));

        // Analytics payloads never contain names.
        $this->assertStringNotContainsString('Officer A', $res->getContent());
        $this->assertStringNotContainsString('Kavitha', $res->getContent());
    }

    public function test_comparisons_include_sample_sizes(): void
    {
        $this->seedSubmissions();
        $this->actingAs($this->admin());
        $res = $this->getJson('/api/admin/analytics/compare?dimension=category')->assertOk();
        $groups = collect($res->json('groups'))->keyBy('key');
        $this->assertSame(1, $groups['public']['n']);
        $this->assertSame(2, $groups['government']['n']);
        $this->assertEquals(3.5, $groups['government']['average_overall_rating']);
        $this->assertSame(10, $res->json('small_sample_threshold'));
        $this->getJson('/api/admin/analytics/compare?dimension=age')->assertOk()->assertJsonCount(8, 'groups');
        $this->getJson('/api/admin/analytics/compare?dimension=office')->assertOk()->assertJsonCount(1, 'groups');
        $this->getJson('/api/admin/analytics/compare?dimension=bogus')->assertStatus(422);
    }

    public function test_submission_list_search_filters_and_detail(): void
    {
        $this->seedSubmissions();
        $this->actingAs($this->admin());
        $this->getJson('/api/admin/submissions')->assertOk()->assertJsonPath('total', 3);
        $this->getJson('/api/admin/submissions?search=Officer')->assertJsonPath('total', 2);
        $this->getJson('/api/admin/submissions?search=batticaloa')->assertJsonPath('total', 2);
        $this->getJson('/api/admin/submissions?category=public')->assertJsonPath('total', 1);
        $this->getJson('/api/admin/submissions?age=41_50')->assertJsonPath('total', 2);
        $this->getJson('/api/admin/submissions?rating=5')->assertJsonPath('total', 1);
        $this->getJson('/api/admin/submissions?language=ta,si')->assertJsonPath('total', 2);
        $this->getJson('/api/admin/submissions?from='.now()->toDateString().'&to='.now()->toDateString())->assertJsonPath('total', 3);
        $this->getJson('/api/admin/submissions?from='.now()->addDay()->toDateString())->assertJsonPath('total', 0);

        $first = FeedbackSubmission::orderBy('id')->first();
        $this->getJson('/api/admin/submissions?search='.$first->reference_number)->assertJsonPath('total', 1);
        $this->getJson('/api/admin/submissions/lookup?reference='.strtolower($first->reference_number))->assertJsonPath('id', $first->id);
        $detail = $this->getJson("/api/admin/submissions/{$first->id}")->assertOk();
        $this->assertSame('Kavitha Rajan', $detail->json('submission.full_name'));
        $this->assertCount(15, $detail->json('submission.answers'));
        $this->assertSame('TAB-01', $detail->json('submission.tablet.code'));
    }

    public function test_exports_and_pdf_reports(): void
    {
        $this->seedSubmissions();
        $this->actingAs($this->admin());

        $csv = $this->get('/api/admin/exports/submissions.csv')->assertOk();
        $content = $csv->streamedContent();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);
        $lines = array_map('str_getcsv', array_filter(preg_split('/\r?\n(?=DA27-|Reference)/', substr($content, 3))));
        $this->assertSame('Reference', $lines[0][0]);
        $this->assertCount(4, $lines);

        $xlsx = $this->get('/api/admin/exports/submissions.xlsx')->assertOk();
        $this->assertStringStartsWith('PK', $xlsx->streamedContent());
        $this->assertStringStartsWith('PK', $this->get('/api/admin/exports/institutions.xlsx')->assertOk()->streamedContent());

        foreach (['overall', 'public', 'government', 'age', 'written'] as $type) {
            $pdf = $this->get("/api/admin/reports/{$type}.pdf")->assertOk();
            $this->assertStringStartsWith('%PDF', $pdf->getContent(), $type);
        }
        $this->get('/api/admin/reports/nope.pdf')->assertNotFound();
        $id = FeedbackSubmission::first()->id;
        $this->assertStringStartsWith('%PDF', $this->get("/api/admin/submissions/{$id}/pdf")->assertOk()->getContent());
    }

    public function test_csv_neutralises_formula_injection(): void
    {
        $this->submit($this->token, $this->payload(['answers' => ['main_recommendation' => ['value' => '=HYPERLINK("http://evil","x")']]]))->assertCreated();
        $this->actingAs($this->admin());
        $content = $this->get('/api/admin/exports/submissions.csv')->streamedContent();
        $this->assertStringContainsString("'=HYPERLINK", $content);
        // ...while the stored answer is untouched.
        $this->assertSame('=HYPERLINK("http://evil","x")', FeedbackAnswer::where('question_key', 'main_recommendation')->value('answer_text'));
    }

    public function test_written_feedback_search_and_themes(): void
    {
        $this->seedSubmissions();
        $this->actingAs($this->admin());
        $all = $this->getJson('/api/admin/written-feedback')->assertOk();
        $this->assertSame(9, $all->json('total')); // 3 submissions × 3 non-empty written answers
        $this->getJson('/api/admin/written-feedback?search=certificate')->assertJsonPath('total', 3);
        $this->getJson('/api/admin/written-feedback?question=main_recommendation&category=government')->assertJsonPath('total', 2);

        $themes = $this->getJson('/api/admin/written-feedback/themes')->assertOk();
        $this->assertSame('keyword-rules', $themes->json('method'));
        $byKey = collect($themes->json('themes'))->keyBy('key');
        // "Birth certificate requests" ×3 plus the Tamil "பதிவு" (registration) ×3 = 6 responses.
        $this->assertSame(6, $byKey['certificates']['count']);
        $this->assertSame(3, $byKey['land']['count']); // Tamil "காணி" matched
        $this->assertNotEmpty($themes->json('repeated'));
    }

    public function test_question_edits_version_the_questionnaire_and_preserve_history(): void
    {
        $this->submit($this->token, $this->payload())->assertCreated();
        $this->actingAs($this->admin());
        $v1 = QuestionnaireVersion::active();
        $q = Question::where('questionnaire_version_id', $v1->id)->where('question_key', 'overall_rating')->first();

        $res = $this->putJson("/api/admin/questions/{$q->id}", ['text' => ['en' => 'Overall, how good is the plan?', 'ta' => 'x', 'si' => 'y']])->assertOk();
        $this->assertTrue($res->json('new_version'));
        $v2 = QuestionnaireVersion::active();
        $this->assertSame(2, $v2->version_number);
        $this->assertSame('Overall, how would you rate the proposed Digital Ambition 2027 plan?', $q->fresh()->question_text); // v1 untouched
        $this->assertSame('Overall, how would you rate the proposed Digital Ambition 2027 plan?',
            FeedbackAnswer::where('question_key', 'overall_rating')->value('question_text_snapshot'));

        // Further edits before any v2 submission stay in v2.
        $this->putJson("/api/admin/questions/{$q->id}", ['required' => false])->assertOk()->assertJson(['new_version' => false]);
        $this->assertSame(2, QuestionnaireVersion::count());

        // Add, disable, reorder, delete.
        $section = $v2->sections()->where('section_key', 'E')->first();
        $new = $this->postJson('/api/admin/questions', ['section_id' => $section->id, 'type' => 'dropdown', 'text' => ['en' => 'Which district do you live in?'],
            'options' => [['label' => ['en' => 'Trincomalee']], ['label' => ['en' => 'Batticaloa']], ['label' => ['en' => 'Ampara']]]])->assertOk();
        $added = Question::where('question_key', 'which_district_do_you_live_in')->firstOrFail();
        $this->assertSame(['trincomalee', 'batticaloa', 'ampara'], $added->options->pluck('option_value')->all());
        $this->postJson("/api/admin/questions/{$added->id}/move", ['direction' => 'up'])->assertOk();
        $this->putJson("/api/admin/questions/{$added->id}", ['type' => 'text'])->assertStatus(422);
        $this->postJson('/api/admin/questions', ['section_id' => $section->id, 'type' => 'single', 'text' => ['en' => 'x'], 'options' => [['label' => ['en' => 'only one']]]])->assertStatus(422);

        $additional = Question::where('questionnaire_version_id', $v2->id)->where('question_key', 'additional_comments')->first();
        $this->putJson("/api/admin/questions/{$additional->id}", ['active' => false])->assertOk();
        [, $token] = [null, $this->token];
        $public = $this->withHeaders(['X-Device-Token' => $token])->getJson('/api/public/questionnaire')->json('questionnaire');
        $keys = collect($public['sections'])->flatMap(fn ($s) => collect($s['questions'])->pluck('key'));
        $this->assertNotContains('additional_comments', $keys);
        $this->assertContains('which_district_do_you_live_in', $keys);

        // Old submission still reads with v1 wording; the v1 question can't be destroyed by deleting from v2.
        $this->deleteJson("/api/admin/questions/{$added->id}")->assertOk();
        $this->assertSame(15, FeedbackSubmission::first()->answers()->count());
    }

    public function test_tablet_management(): void
    {
        $this->actingAs($this->admin());
        $this->postJson('/api/admin/tablets', ['device_code' => 'TAB-01', 'device_name' => 'dup'])->assertStatus(422);
        $list = $this->getJson('/api/admin/tablets')->assertOk();
        $this->assertTrue($list->json('tablets.0.paired'));
        $id = $list->json('tablets.0.id');
        $this->putJson("/api/admin/tablets/{$id}", ['active' => false, 'device_name' => 'Front desk'])->assertOk()->assertJsonPath('tablet.active', false);
        $this->submit($this->token, $this->payload())->assertStatus(403);
        $this->putJson("/api/admin/tablets/{$id}", ['active' => true])->assertOk();
        $this->submit($this->token, $this->payload())->assertCreated();
        $this->deleteJson("/api/admin/tablets/{$id}")->assertStatus(422); // has submissions
        $this->postJson("/api/admin/tablets/{$id}/unpair")->assertOk()->assertJsonPath('tablet.paired', false);
    }

    public function test_settings_and_admin_accounts(): void
    {
        $me = $this->admin();
        $this->actingAs($me);
        $this->putJson('/api/admin/settings', ['minor_policy' => 'not_permitted', 'success_auto_reset_seconds' => 60])->assertOk()
            ->assertJsonPath('settings.minor_policy', 'not_permitted');
        $this->putJson('/api/admin/settings', ['minor_policy' => 'anything'])->assertStatus(422);
        $this->deleteJson("/api/admin/admins/{$me->id}")->assertStatus(422);
        $other = $this->postJson('/api/admin/admins', ['name' => 'Second', 'email' => 'second@example.test', 'password' => 'another-pass-77'])->assertCreated();
        $this->deleteJson('/api/admin/admins/'.$other->json('admin.id'))->assertOk();
    }
}
