<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Question;
use App\Models\QuestionnaireVersion;
use App\Services\QuestionnaireService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Every change goes through QuestionnaireService::editableVersion(): if the active questionnaire already has
 * submissions, a new version is created first, so answers already given keep their original wording and options.
 */
class QuestionController extends Controller
{
    public function __construct(private QuestionnaireService $service) {}

    public function index(): JsonResponse
    {
        return response()->json($this->payload());
    }

    public function version(QuestionnaireVersion $version): JsonResponse
    {
        return response()->json(['version' => $this->service->presentAdmin($version)]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request, creating: true);

        return $this->mutate(function (QuestionnaireVersion $v) use ($data) {
            $section = $this->service->resolveSection($v, $data['section_id']);
            $key = Str::slug(Str::limit($data['text']['en'], 40, ''), '_') ?: 'question';
            $base = $key;
            $i = 2;
            while (Question::where('question_key', $key)->exists()) {
                $key = $base.'_'.$i++;
            }
            $question = $section->questions()->create([
                'questionnaire_version_id' => $v->id,
                'question_key' => $key,
                'question_type' => $data['type'],
                'display_order' => ($v->questions()->where('questionnaire_section_id', $section->id)->max('display_order') ?? 0) + 1,
                'active' => true,
            ] + $this->attributes($data));
            $this->syncOptions($question, $data);
            $this->renumber($v);
        });
    }

    public function update(Request $request, Question $question): JsonResponse
    {
        $data = $this->validated($request, creating: false, existing: $question);

        return $this->mutate(function (QuestionnaireVersion $v) use ($data, $question) {
            $q = $this->service->resolveQuestion($v, $question->id);
            if (isset($data['section_id'])) {
                $q->questionnaire_section_id = $this->service->resolveSection($v, $data['section_id'])->id;
            }
            $q->fill($this->attributes($data, $q));
            if (array_key_exists('active', $data)) {
                $q->active = $data['active'];
            }
            $q->save();
            if (array_key_exists('options', $data)) {
                $this->syncOptions($q, $data);
            }
            $this->renumber($v);
        });
    }

    public function move(Request $request, Question $question): JsonResponse
    {
        $dir = $request->validate(['direction' => ['required', Rule::in(['up', 'down'])]])['direction'];

        return $this->mutate(function (QuestionnaireVersion $v) use ($question, $dir) {
            $q = $this->service->resolveQuestion($v, $question->id);
            $siblings = $v->questions()->where('questionnaire_section_id', $q->questionnaire_section_id)->orderBy('display_order')->get()->values();
            $idx = $siblings->search(fn ($s) => $s->id === $q->id);
            $swap = $dir === 'up' ? $idx - 1 : $idx + 1;
            if ($swap >= 0 && $swap < $siblings->count()) {
                $other = $siblings[$swap];
                [$a, $b] = [$q->display_order, $other->display_order];
                $q->update(['display_order' => $b]);
                $other->update(['display_order' => $a]);
            }
            $this->renumber($v);
        });
    }

    public function destroy(Question $question): JsonResponse
    {
        return $this->mutate(function (QuestionnaireVersion $v) use ($question) {
            $this->service->resolveQuestion($v, $question->id)->delete();
            $this->renumber($v);
        });
    }

    public function updateSection(Request $request, int $section): JsonResponse
    {
        $data = $request->validate([
            'title.en' => ['required', 'string', 'max:190'],
            'title.ta' => ['nullable', 'string', 'max:190'],
            'title.si' => ['nullable', 'string', 'max:190'],
            'description.en' => ['nullable', 'string', 'max:1000'],
            'description.ta' => ['nullable', 'string', 'max:1000'],
            'description.si' => ['nullable', 'string', 'max:1000'],
        ]);

        return $this->mutate(function (QuestionnaireVersion $v) use ($data, $section) {
            $s = $this->service->resolveSection($v, $section);
            $s->update([
                'title' => $data['title']['en'],
                'description' => $data['description']['en'] ?? null,
                'translations' => [
                    'ta' => array_filter(['title' => $data['title']['ta'] ?? null, 'description' => $data['description']['ta'] ?? null]),
                    'si' => array_filter(['title' => $data['title']['si'] ?? null, 'description' => $data['description']['si'] ?? null]),
                ],
            ]);
        });
    }

    private function mutate(callable $change): JsonResponse
    {
        $cloned = false;
        DB::transaction(function () use ($change, &$cloned) {
            $v = $this->service->editableVersion($cloned);
            $change($v);
            $v->touch();
        });

        return response()->json($this->payload() + [
            'message' => $cloned
                ? 'Saved. The previous version already had submissions, so a new questionnaire version was created; earlier answers keep their original wording.'
                : 'Saved.',
            'new_version' => $cloned,
        ]);
    }

    private function payload(): array
    {
        $active = $this->service->activeOrFail();

        return [
            'active' => $this->service->presentAdmin($active),
            'versions' => QuestionnaireVersion::withCount('submissions')->orderByDesc('version_number')->get()
                ->map(fn ($v) => $v->only(['id', 'version_number', 'title', 'active', 'created_at', 'updated_at', 'submissions_count'])),
            'types' => Question::TYPES,
        ];
    }

    private function validated(Request $request, bool $creating, ?Question $existing = null): array
    {
        $type = $creating ? $request->input('type') : $existing->question_type;
        $rules = [
            'text.en' => [$creating ? 'required' : 'sometimes', 'string', 'max:1000'],
            'text.ta' => ['nullable', 'string', 'max:1000'],
            'text.si' => ['nullable', 'string', 'max:1000'],
            'description.en' => ['nullable', 'string', 'max:1000'],
            'description.ta' => ['nullable', 'string', 'max:1000'],
            'description.si' => ['nullable', 'string', 'max:1000'],
            'required' => ['sometimes', 'boolean'],
            'active' => ['sometimes', 'boolean'],
            'section_id' => [$creating ? 'required' : 'sometimes', 'integer', 'exists:questionnaire_sections,id'],
            'options' => ['sometimes', 'array', 'max:30'],
            'options.*.value' => ['nullable', 'string', 'max:60', 'regex:/^[a-z0-9_]+$/'],
            'options.*.label.en' => ['required', 'string', 'max:255'],
            'options.*.label.ta' => ['nullable', 'string', 'max:255'],
            'options.*.label.si' => ['nullable', 'string', 'max:255'],
            'options.*.is_other' => ['sometimes', 'boolean'],
        ];
        if ($creating) {
            $rules['type'] = ['required', Rule::in(Question::TYPES)];
        } elseif ($request->has('type') && $request->input('type') !== $existing->question_type) {
            throw ValidationException::withMessages(['type' => 'A question\'s type cannot be changed, because that would make its answers incomparable across versions. Disable it and add a new question instead.']);
        }
        $data = $request->validate($rules);

        if (in_array($type, ['single', 'multiple', 'dropdown'], true) && ($creating || array_key_exists('options', $data)) && count($data['options'] ?? []) < 2) {
            throw ValidationException::withMessages(['options' => 'Choice questions need at least two options.']);
        }
        if ($type === 'rating' && ($creating || array_key_exists('options', $data)) && count($data['options'] ?? []) !== 5) {
            throw ValidationException::withMessages(['options' => 'Five-point ratings need exactly five labels (1 to 5).']);
        }
        if (in_array($type, Question::TEXT_TYPES, true)) {
            unset($data['options']);
        }
        $data['type'] = $type;

        return $data;
    }

    private function attributes(array $data, ?Question $q = null): array
    {
        $out = [];
        if (isset($data['text'])) {
            $out['question_text'] = $data['text']['en'] ?? $q?->question_text;
        }
        if (isset($data['text']) || array_key_exists('description', $data)) {
            $out['description'] = $data['description']['en'] ?? null;
            $out['translations'] = [
                'ta' => array_filter(['text' => $data['text']['ta'] ?? null, 'description' => $data['description']['ta'] ?? null]),
                'si' => array_filter(['text' => $data['text']['si'] ?? null, 'description' => $data['description']['si'] ?? null]),
            ];
        }
        if (array_key_exists('required', $data)) {
            $out['required'] = $data['required'];
        }

        return $out;
    }

    private function syncOptions(Question $q, array $data): void
    {
        if (! isset($data['options'])) {
            return;
        }
        $q->options()->delete();
        $used = [];
        foreach (array_values($data['options']) as $i => $o) {
            $value = $q->question_type === 'rating'
                ? (string) ($i + 1)
                : (($o['value'] ?? null) ?: (Str::slug(Str::limit($o['label']['en'], 40, ''), '_') ?: 'option'));
            $base = $value;
            $n = 2;
            while (in_array($value, $used, true)) {
                $value = $base.'_'.$n++;
            }
            $used[] = $value;
            $q->options()->create([
                'option_value' => $value,
                'option_label' => $o['label']['en'],
                'is_other' => (bool) ($o['is_other'] ?? false),
                'translations' => array_filter(['ta' => $o['label']['ta'] ?? null, 'si' => $o['label']['si'] ?? null]),
                'display_order' => $i + 1,
            ]);
        }
    }

    /** Keeps display_order sequential across sections so question numbers stay tidy. */
    private function renumber(QuestionnaireVersion $v): void
    {
        $n = 0;
        foreach ($v->sections()->with('questions')->get() as $s) {
            foreach ($s->questions as $q) {
                if ($q->display_order !== ++$n) {
                    $q->update(['display_order' => $n]);
                }
            }
        }
    }
}
