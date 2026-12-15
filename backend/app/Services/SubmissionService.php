<?php

namespace App\Services;

use App\Models\ConsentRecord;
use App\Models\FeedbackSubmission;
use App\Models\Question;
use App\Models\QuestionnaireVersion;
use App\Models\Setting;
use App\Models\TabletDevice;
use App\Support\Catalog;
use Illuminate\Database\QueryException;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class SubmissionService
{
    private const REF_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

    public const TEXT_MAX = 5000;

    public const OTHER_MAX = 500;

    /**
     * @return array{submission: FeedbackSubmission, duplicate: bool}
     */
    public function submit(array $input, ?TabletDevice $tablet, string $channel = 'tablet'): array
    {
        // Idempotent retry: the tablet or phone re-sends the same client_submission_id after a network failure.
        $clientId = is_string($input['client_submission_id'] ?? null) ? $input['client_submission_id'] : null;
        if ($clientId && ($existing = $this->existingFor($clientId, $tablet))) {
            return ['submission' => $existing, 'duplicate' => true];
        }

        $data = $this->validateParticipant($input);
        $version = QuestionnaireVersion::with(['questions' => fn ($q) => $q->where('active', true), 'questions.options'])
            ->findOrFail($data['questionnaire_version_id']);
        $answers = $this->validateAnswers($input['answers'] ?? [], $version);

        try {
            $submission = DB::transaction(fn () => $this->store($data, $answers, $version, $tablet, $channel));
        } catch (QueryException $e) {
            // Two identical requests raced: the unique index on client_submission_id let only one through.
            if ($existing = $this->existingFor($data['client_submission_id'], $tablet)) {
                return ['submission' => $existing, 'duplicate' => true];
            }
            throw $e;
        }

        return ['submission' => $submission, 'duplicate' => false];
    }

    private function existingFor(string $clientId, ?TabletDevice $tablet): ?FeedbackSubmission
    {
        $existing = FeedbackSubmission::where('client_submission_id', $clientId)->first();
        // A retry must come from the same tablet (or, for QR phones, again from a QR phone).
        if ($existing && $existing->tablet_device_id !== $tablet?->id) {
            throw ValidationException::withMessages(['client_submission_id' => 'This submission identifier is already in use.']);
        }

        return $existing;
    }

    private function validateParticipant(array $input): array
    {
        $p = $input['participant'] ?? [];
        if (is_array($p)) {
            foreach (['full_name', 'government_office'] as $f) {
                if (isset($p[$f]) && is_string($p[$f])) {
                    // Collapse runs of whitespace; trimming is done by the TrimStrings middleware too.
                    $p[$f] = trim(preg_replace('/\s+/u', ' ', $p[$f]));
                }
            }
            if (($p['participant_category'] ?? null) !== 'government') {
                $p['government_office'] = null;
            }
            $input['participant'] = $p;
        }

        $v = Validator::make($input, [
            'client_submission_id' => ['required', 'uuid'],
            'questionnaire_version_id' => ['required', 'integer', 'exists:questionnaire_versions,id'],
            'participant' => ['required', 'array'],
            'participant.full_name' => ['required', 'string', 'min:2', 'max:150', 'regex:/^[^\p{C}<>]+$/u'],
            'participant.participant_category' => ['required', Rule::in(array_keys(Catalog::CATEGORIES))],
            'participant.government_office' => ['nullable', 'required_if:participant.participant_category,government', 'string', 'min:2', 'max:190', 'regex:/^[^\p{C}<>]+$/u'],
            'participant.age_category' => ['required', Rule::in(array_keys(Catalog::AGE_CATEGORIES))],
            'participant.under_18' => [Rule::requiredIf(fn () => in_array($p['age_category'] ?? null, Catalog::MIXED_AGE_CATEGORIES, true)), 'nullable', 'boolean'],
            'participant.preferred_language' => ['required', Rule::in(array_keys(Catalog::LANGUAGES))],
            'consent' => ['required', 'array'],
            'consent.participant' => ['accepted'],
            'consent.guardian' => ['nullable', 'boolean'],
            'consent.consent_text_version' => ['required', 'string', 'max:30'],
        ], [
            'participant.government_office.required_if' => 'Please enter your government office or institution name.',
            'participant.full_name.regex' => 'The name contains characters that are not allowed.',
            'consent.participant.accepted' => 'Consent is required before submitting.',
        ]);
        $data = $v->validate();

        $age = $data['participant']['age_category'];
        $isMinor = in_array($age, Catalog::MINOR_AGE_CATEGORIES, true)
            || (in_array($age, Catalog::MIXED_AGE_CATEGORIES, true) && ! empty($data['participant']['under_18']));

        if ($isMinor) {
            if (Setting::get('minor_policy') === 'not_permitted') {
                throw ValidationException::withMessages(['participant.age_category' => 'minors_not_permitted']);
            }
            if (empty($data['consent']['guardian'])) {
                throw ValidationException::withMessages(['consent.guardian' => 'Parent or guardian consent is required for participants under 18.']);
            }
        }
        $data['is_minor'] = $isMinor;

        return $data;
    }

    /**
     * Validates answers against the questionnaire version the participant was shown.
     *
     * @return array<string, array{question: Question, value: mixed, other: ?string}>
     */
    private function validateAnswers(mixed $answers, QuestionnaireVersion $version): array
    {
        if (! is_array($answers)) {
            throw ValidationException::withMessages(['answers' => 'Answers are missing.']);
        }
        $errors = [];
        $clean = [];
        foreach ($version->questions as $q) {
            $raw = $answers[$q->question_key] ?? null;
            $value = is_array($raw) && array_key_exists('value', $raw) ? $raw['value'] : null;
            $other = is_array($raw) && isset($raw['other_text']) && is_string($raw['other_text']) ? trim($raw['other_text']) : null;
            $field = "answers.{$q->question_key}";
            $allowed = $q->options->pluck('option_value')->all();
            $otherValues = $q->options->where('is_other', true)->pluck('option_value')->all();

            switch ($q->question_type) {
                case 'text':
                case 'textarea':
                    if ($value !== null && ! is_string($value)) {
                        $errors[$field] = 'Invalid answer.';
                        break;
                    }
                    // Written feedback is stored exactly as typed (apart from surrounding whitespace).
                    $value = $value === null ? null : trim(str_replace("\r\n", "\n", $value));
                    $value = $value === '' ? null : $value;
                    $max = $q->question_type === 'text' ? 500 : self::TEXT_MAX;
                    if ($value !== null && mb_strlen($value) > $max) {
                        $errors[$field] = "Please keep this answer under {$max} characters.";
                    }
                    break;
                case 'rating':
                    if ($value !== null && $value !== '') {
                        $value = (string) $value;
                        if (! in_array($value, $allowed, true)) {
                            $errors[$field] = 'Please choose a rating from 1 to 5.';
                        }
                    } else {
                        $value = null;
                    }
                    break;
                case 'single':
                case 'dropdown':
                    $value = $value === '' ? null : $value;
                    if ($value !== null && (! is_string($value) || ! in_array($value, $allowed, true))) {
                        $errors[$field] = 'Please choose one of the listed options.';
                    }
                    break;
                case 'multiple':
                    $value = $value ?? [];
                    if (! is_array($value) || array_filter($value, fn ($x) => ! is_string($x) || ! in_array($x, $allowed, true))) {
                        $errors[$field] = 'Please choose from the listed options.';
                        break;
                    }
                    $value = array_values(array_unique($value));
                    $value = $value === [] ? null : $value;
                    break;
            }

            if (! isset($errors[$field]) && $q->required && $value === null) {
                $errors[$field] = 'This question requires an answer.';
            }
            // "Other – please specify" text only applies when an "other" option is selected.
            $selectedOther = array_intersect((array) $value, $otherValues) !== [];
            $other = $selectedOther && $other !== '' ? $other : null;
            if ($other !== null && mb_strlen($other) > self::OTHER_MAX) {
                $errors[$field.'.other_text'] = 'Please keep this under '.self::OTHER_MAX.' characters.';
            }
            if ($other !== null && preg_match('/\p{Cc}/u', str_replace(["\n", "\t"], '', $other))) {
                $errors[$field.'.other_text'] = 'Invalid characters.';
            }

            $clean[$q->question_key] = ['question' => $q, 'value' => $value, 'other' => $other];
        }

        if ($errors) {
            throw ValidationException::withMessages($errors);
        }

        return $clean;
    }

    private function store(array $data, array $answers, QuestionnaireVersion $version, ?TabletDevice $tablet, string $channel): FeedbackSubmission
    {
        $p = $data['participant'];
        $now = now();

        $submission = FeedbackSubmission::create([
            'reference_number' => $this->newReference(),
            'client_submission_id' => $data['client_submission_id'],
            'full_name' => $p['full_name'],
            'participant_category' => $p['participant_category'],
            'government_office' => $p['participant_category'] === 'government' ? $p['government_office'] : null,
            'age_category' => $p['age_category'],
            'preferred_language' => $p['preferred_language'],
            'is_minor' => $data['is_minor'],
            'tablet_device_id' => $tablet?->id,
            'channel' => $tablet ? 'tablet' : $channel,
            'questionnaire_version_id' => $version->id,
            'overall_rating' => isset($answers[Catalog::KEY_OVERALL]['value']) ? (int) $answers[Catalog::KEY_OVERALL]['value'] : null,
            'support_level' => $answers[Catalog::KEY_SUPPORT]['value'] ?? null,
            'consent_status' => $data['is_minor'] ? 'participant_and_guardian' : 'participant',
            'submitted_at' => $now,
        ]);

        $consents = [['consent_type' => 'participant']];
        if ($data['is_minor']) {
            $consents[] = ['consent_type' => 'guardian'];
        }
        foreach ($consents as $c) {
            ConsentRecord::create($c + [
                'submission_id' => $submission->id,
                'consent_text_version' => $data['consent']['consent_text_version'],
                'consent_given' => true,
                'created_at' => $now,
            ]);
        }

        foreach ($answers as $key => ['question' => $q, 'value' => $value, 'other' => $other]) {
            $labels = $q->options->pluck('option_label', 'option_value');
            $isText = in_array($q->question_type, Question::TEXT_TYPES, true);
            $display = match (true) {
                $value === null => null,
                $isText => $value,
                default => collect((array) $value)->map(fn ($v) => $labels[$v] ?? $v)->implode('; '),
            };
            if ($display !== null && $other !== null) {
                $display .= " ({$other})";
            }

            $answer = $submission->answers()->create([
                'question_id' => $q->id,
                'question_key' => $key,
                'question_text_snapshot' => $q->question_text,
                'answer_type' => $q->question_type,
                'answer_value' => $value === null ? null : json_encode($value, JSON_UNESCAPED_UNICODE),
                'answer_display_snapshot' => $display,
                'options_snapshot' => $q->hasOptions()
                    ? $q->options->map(fn ($o) => ['value' => $o->option_value, 'label' => $o->option_label])->values()->all()
                    : null,
                'answer_numeric' => $q->question_type === 'rating' && $value !== null ? (int) $value : null,
                'answer_text' => $isText ? $value : null,
                'other_text' => $other,
                'created_at' => $now,
            ]);

            if (! $isText && $value !== null) {
                $rows = array_map(fn ($v) => [
                    'answer_id' => $answer->id,
                    'submission_id' => $submission->id,
                    'question_key' => $key,
                    'option_value' => (string) $v,
                ], (array) $value);
                DB::table('feedback_answer_selections')->insert($rows);
            }
        }

        $tablet?->forceFill(['last_seen_at' => $now])->save();

        return $submission;
    }

    private function newReference(): string
    {
        for ($i = 0; $i < 10; $i++) {
            $code = '';
            for ($j = 0; $j < 6; $j++) {
                $code .= self::REF_ALPHABET[random_int(0, strlen(self::REF_ALPHABET) - 1)];
            }
            $ref = 'DA27-'.substr($code, 0, 3).'-'.substr($code, 3);
            if (! FeedbackSubmission::where('reference_number', $ref)->exists()) {
                return $ref;
            }
        }
        throw new \RuntimeException('Could not allocate a unique reference number.');
    }
}
