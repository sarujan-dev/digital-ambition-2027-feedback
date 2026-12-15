<?php

namespace App\Services;

use App\Models\FeedbackSubmission;
use App\Models\Question;
use App\Models\QuestionnaireSection;
use App\Models\QuestionnaireVersion;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Questionnaire versions are immutable once a submission refers to them. Any edit made while the
 * active version already has submissions first copies it to a new version (copy-on-write), so
 * historical answers always keep the wording and options that participants actually saw.
 */
class QuestionnaireService
{
    public function importFromFile(string $path): QuestionnaireVersion
    {
        $data = json_decode(file_get_contents($path), true, flags: JSON_THROW_ON_ERROR);

        return DB::transaction(function () use ($data) {
            QuestionnaireVersion::query()->update(['active' => false]);
            $version = QuestionnaireVersion::create([
                'version_number' => (QuestionnaireVersion::max('version_number') ?? 0) + 1,
                'title' => $data['title'],
                'active' => true,
            ]);

            $order = 0;
            foreach ($data['sections'] as $sIndex => $s) {
                $section = $version->sections()->create([
                    'section_key' => $s['key'],
                    'title' => $s['title']['en'],
                    'description' => $s['description']['en'] ?? null,
                    'translations' => $this->sectionTranslations($s),
                    'display_order' => $sIndex + 1,
                ]);
                foreach ($s['questions'] as $q) {
                    $question = $section->questions()->create([
                        'questionnaire_version_id' => $version->id,
                        'question_key' => $q['key'],
                        'question_text' => $q['text']['en'],
                        'description' => $q['description']['en'] ?? null,
                        'question_type' => $q['type'],
                        'required' => $q['required'] ?? false,
                        'display_order' => ++$order,
                        'active' => true,
                        'translations' => $this->questionTranslations($q),
                    ]);
                    $options = $q['options'] ?? (isset($q['scale']) ? $data['scales'][$q['scale']] : []);
                    foreach ($options as $oIndex => $o) {
                        $question->options()->create([
                            'option_value' => $o['value'],
                            'option_label' => $o['label']['en'],
                            'is_other' => $o['other'] ?? false,
                            'translations' => array_filter(['ta' => $o['label']['ta'] ?? null, 'si' => $o['label']['si'] ?? null]),
                            'display_order' => $oIndex + 1,
                        ]);
                    }
                }
            }

            return $version;
        });
    }

    private function sectionTranslations(array $s): array
    {
        $out = [];
        foreach (['ta', 'si'] as $lang) {
            $out[$lang] = array_filter([
                'title' => $s['title'][$lang] ?? null,
                'description' => $s['description'][$lang] ?? null,
            ]);
        }

        return $out;
    }

    private function questionTranslations(array $q): array
    {
        $out = [];
        foreach (['ta', 'si'] as $lang) {
            $out[$lang] = array_filter([
                'text' => $q['text'][$lang] ?? null,
                'description' => $q['description'][$lang] ?? null,
            ]);
        }

        return $out;
    }

    public function activeOrFail(): QuestionnaireVersion
    {
        return QuestionnaireVersion::active() ?? throw new RuntimeException('No active questionnaire. Run the database seeder.');
    }

    /** The structure sent to tablets: active sections and questions only, with all three languages. */
    public function presentPublic(QuestionnaireVersion $version): array
    {
        $version->load(['sections.questions' => fn ($q) => $q->where('active', true), 'sections.questions.options']);

        return [
            'version_id' => $version->id,
            'version_number' => $version->version_number,
            'sections' => $version->sections
                ->filter(fn ($s) => $s->questions->isNotEmpty())
                ->values()
                ->map(fn (QuestionnaireSection $s) => [
                    'key' => $s->section_key,
                    'title' => $this->tri($s->title, $s->translations, 'title'),
                    'description' => $s->description ? $this->tri($s->description, $s->translations, 'description') : null,
                    'questions' => $s->questions->map(fn (Question $q) => $this->presentQuestion($q))->values(),
                ]),
        ];
    }

    /** The structure the admin editor uses: everything, including disabled questions. */
    public function presentAdmin(QuestionnaireVersion $version): array
    {
        $version->load(['sections.questions.options']);

        return [
            'id' => $version->id,
            'version_number' => $version->version_number,
            'title' => $version->title,
            'active' => $version->active,
            'created_at' => $version->created_at,
            'submission_count' => $version->submissions()->count(),
            'sections' => $version->sections->map(fn (QuestionnaireSection $s) => [
                'id' => $s->id,
                'key' => $s->section_key,
                'title' => $this->tri($s->title, $s->translations, 'title'),
                'description' => $this->tri($s->description, $s->translations, 'description'),
                'questions' => $s->questions->map(fn (Question $q) => $this->presentQuestion($q) + [
                    'id' => $q->id,
                    'active' => $q->active,
                    'display_order' => $q->display_order,
                ])->values(),
            ]),
        ];
    }

    private function presentQuestion(Question $q): array
    {
        return [
            'key' => $q->question_key,
            'type' => $q->question_type,
            'required' => $q->required,
            'text' => $this->tri($q->question_text, $q->translations, 'text'),
            'description' => $this->tri($q->description, $q->translations, 'description'),
            'options' => $q->options->map(fn ($o) => [
                'value' => $o->option_value,
                'label' => ['en' => $o->option_label, 'ta' => $o->translations['ta'] ?? null, 'si' => $o->translations['si'] ?? null],
                'is_other' => $o->is_other,
            ])->values(),
        ];
    }

    private function tri(?string $en, ?array $translations, string $field): array
    {
        return [
            'en' => $en,
            'ta' => $translations['ta'][$field] ?? null,
            'si' => $translations['si'][$field] ?? null,
        ];
    }

    /**
     * Returns the version that may be edited. If the active version has submissions, it is copied
     * to a new active version first. $wasCloned tells the caller to remap ids by key.
     */
    public function editableVersion(?bool &$wasCloned = null): QuestionnaireVersion
    {
        $active = $this->activeOrFail();
        $wasCloned = false;
        if (! FeedbackSubmission::where('questionnaire_version_id', $active->id)->exists()) {
            return $active;
        }
        $wasCloned = true;

        return $this->cloneVersion($active);
    }

    public function cloneVersion(QuestionnaireVersion $source): QuestionnaireVersion
    {
        return DB::transaction(function () use ($source) {
            $source->load('sections.questions.options');
            QuestionnaireVersion::query()->update(['active' => false]);
            $copy = QuestionnaireVersion::create([
                'version_number' => QuestionnaireVersion::max('version_number') + 1,
                'title' => $source->title,
                'active' => true,
                'based_on_version_id' => $source->id,
            ]);
            foreach ($source->sections as $s) {
                $section = $copy->sections()->create($s->only(['section_key', 'title', 'description', 'translations', 'display_order']));
                foreach ($s->questions as $q) {
                    $question = $section->questions()->create($q->only([
                        'question_key', 'question_text', 'description', 'question_type', 'required', 'display_order', 'active', 'translations',
                    ]) + ['questionnaire_version_id' => $copy->id]);
                    foreach ($q->options as $o) {
                        $question->options()->create($o->only(['option_value', 'option_label', 'is_other', 'translations', 'display_order']));
                    }
                }
            }

            return $copy;
        });
    }

    /** Finds, in $version, the question that corresponds (by key) to a question id from any version. */
    public function resolveQuestion(QuestionnaireVersion $version, int $questionId): Question
    {
        $original = Question::findOrFail($questionId);

        return $version->questions()->where('question_key', $original->question_key)->firstOrFail();
    }

    public function resolveSection(QuestionnaireVersion $version, int $sectionId): QuestionnaireSection
    {
        $original = QuestionnaireSection::findOrFail($sectionId);

        return $version->sections()->where('section_key', $original->section_key)->firstOrFail();
    }

    /** Latest label for each option of a question key, falling back to older versions. Used by analytics. */
    public function optionLabels(string $questionKey): array
    {
        $rows = DB::table('question_options')
            ->join('questions', 'questions.id', '=', 'question_options.question_id')
            ->join('questionnaire_versions', 'questionnaire_versions.id', '=', 'questions.questionnaire_version_id')
            ->where('questions.question_key', $questionKey)
            ->orderBy('questionnaire_versions.version_number')
            ->orderBy('question_options.display_order')
            ->get(['question_options.option_value', 'question_options.option_label', 'question_options.display_order', 'questionnaire_versions.version_number']);

        // Order by the newest version's display order; options only present in old versions go last.
        $latest = $rows->max('version_number');
        $labels = [];
        foreach ($rows->sortBy(fn ($r) => [$r->version_number === $latest ? 0 : 1, $r->display_order]) as $r) {
            $labels[$r->option_value] ??= $r->option_label;
            if ($r->version_number === $latest) {
                $labels[$r->option_value] = $r->option_label;
            }
        }

        return $labels;
    }

    public function questionText(string $questionKey): ?string
    {
        return Question::where('question_key', $questionKey)
            ->join('questionnaire_versions', 'questionnaire_versions.id', '=', 'questions.questionnaire_version_id')
            ->orderByDesc('questionnaire_versions.version_number')
            ->value('questions.question_text');
    }
}
