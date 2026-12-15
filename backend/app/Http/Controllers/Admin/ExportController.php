<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\AnalyticsService;
use App\Services\ExportService;
use App\Services\ReportService;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ExportController extends Controller
{
    public function __construct(private ExportService $exports, private ReportService $reports) {}

    public function submissions(Request $request, string $format): Response
    {
        $f = AnalyticsService::filtersFrom($request->query());
        $name = 'digital-ambition-2027-submissions-'.now()->format('Ymd-His');

        return match ($format) {
            'csv' => $this->exports->csv($f, $name.'.csv'),
            'xlsx' => $this->exports->submissionsXlsx($f, $name.'.xlsx'),
            default => abort(404),
        };
    }

    public function institutions(Request $request): Response
    {
        return $this->exports->institutionsXlsx(AnalyticsService::filtersFrom($request->query()), 'digital-ambition-2027-institutions-'.now()->format('Ymd-His').'.xlsx');
    }

    public function report(Request $request, string $type): Response
    {
        @set_time_limit(120);

        return $this->reports->pdf($type, AnalyticsService::filtersFrom($request->query()));
    }
}
