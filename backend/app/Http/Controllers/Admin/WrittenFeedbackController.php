<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use App\Services\ThemeService;
use App\Services\WrittenFeedbackService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WrittenFeedbackController extends Controller
{
    public function __construct(private WrittenFeedbackService $written, private ThemeService $themes) {}

    public function index(Request $request): JsonResponse
    {
        [$f, $key, $search] = $this->params($request);
        $q = $this->written->query($f, $key, $search);
        $ids = $request->query('ids');
        if (is_string($ids) && $ids !== '') {
            $q->whereIn('a.id', array_slice(array_map('intval', explode(',', $ids)), 0, 500));
        }
        $theme = (string) $request->query('theme', '');
        if ($theme !== '' && isset(ThemeService::THEMES[$theme])) {
            // Theme matching runs in PHP, so filter the (small) result set after loading.
            $all = $q->orderByDesc('a.id')->get()->filter(fn ($r) => in_array($theme, $this->themes->themesFor($r->answer_text), true))->values();
            $page = max(1, (int) $request->query('page', 1));

            return response()->json(['data' => $all->forPage($page, 25)->values(), 'total' => $all->count(), 'current_page' => $page, 'last_page' => max(1, (int) ceil($all->count() / 25))]);
        }

        return response()->json($q->orderByDesc('a.id')->paginate(25));
    }

    public function themes(Request $request): JsonResponse
    {
        [$f, $key, $search] = $this->params($request);
        $rows = $this->written->query($f, $key, $search)->orderBy('a.id')->get(['a.id', 'a.answer_text']);

        return response()->json($this->themes->analyse($rows->map(fn ($r) => ['id' => $r->id, 'text' => $r->answer_text])->all())
            + ['questions' => $this->written->questionLabels(), 'theme_keywords' => collect(ThemeService::THEMES)->map(fn ($t) => ['label' => $t[0], 'keywords' => $t[1]])]);
    }

    private function params(Request $request): array
    {
        $key = $request->query('question');
        $key = is_string($key) && in_array($key, $this->written->questionKeys(), true) ? $key : null;
        $search = $request->query('search');

        return [AnalyticsService::filtersFrom($request->query()), $key, is_string($search) ? mb_substr($search, 0, 100) : null];
    }
}
