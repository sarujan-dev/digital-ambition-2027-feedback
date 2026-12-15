<?php

namespace App\Services;

use App\Models\FeedbackSubmission;
use App\Support\Catalog;
use Mpdf\Config\ConfigVariables;
use Mpdf\Config\FontVariables;
use Mpdf\Mpdf;
use Symfony\Component\HttpFoundation\Response;

class ReportService
{
    public const TYPES = [
        'overall' => 'Overall Analytics Report',
        'public' => 'Public Participant Analysis',
        'government' => 'Government Participant Analysis',
        'age' => 'Age Group Analysis',
        'written' => 'Written Feedback Report',
    ];

    public function __construct(
        private AnalyticsService $analytics,
        private WrittenFeedbackService $written,
        private ThemeService $themes,
    ) {}

    public function pdf(string $type, array $filters): Response
    {
        abort_unless(isset(self::TYPES[$type]), 404);
        if ($type === 'public') {
            $filters['category'] = ['public'];
        }
        if ($type === 'government') {
            $filters['category'] = ['government'];
        }

        $data = [
            'type' => $type,
            'title' => self::TYPES[$type],
            'filters' => $filters,
            'filterText' => $this->describeFilters($filters),
            'generated' => now(),
            'overview' => $this->analytics->overview($filters),
        ];
        if ($type === 'government') {
            $data['offices'] = $this->analytics->offices($filters);
            $data['officeCompare'] = $this->analytics->compare('office', $filters, 15);
        }
        if ($type === 'age') {
            $data['compare'] = $this->analytics->compare('age', $filters);
        }
        if ($type === 'overall') {
            $data['compare'] = $this->analytics->compare('category', $filters);
        }
        if (in_array($type, ['overall', 'public', 'government'], true)) {
            $data['recommendations'] = $this->written->query($filters, 'main_recommendation')->orderByDesc('a.id')->limit(25)->get();
        }
        if ($type === 'written') {
            $rows = $this->written->query($filters)->orderBy('a.question_key')->orderBy('s.submitted_at')->get();
            $data['writtenGroups'] = $rows->groupBy('question_key');
            $data['writtenLabels'] = $this->written->questionLabels();
            $data['themes'] = $this->themes->analyse($rows->map(fn ($r) => ['id' => $r->id, 'text' => $r->answer_text])->all());
        }

        return $this->render('reports.analytics', $data, 'digital-ambition-2027-'.$type.'-report-'.now()->format('Ymd-His').'.pdf');
    }

    public function submissionPdf(FeedbackSubmission $s): Response
    {
        $s->load(['answers' => fn ($q) => $q->orderBy('id'), 'tablet', 'version', 'consents']);

        return $this->render('reports.submission', ['s' => $s, 'generated' => now(), 'title' => 'Individual Feedback Record'],
            'feedback-'.$s->reference_number.'.pdf');
    }

    private function describeFilters(array $f): string
    {
        $parts = [];
        if ($f['category'] ?? []) {
            $parts[] = 'Category: '.implode(', ', array_map(fn ($k) => Catalog::CATEGORIES[$k], $f['category']));
        }
        if ($f['age'] ?? []) {
            $parts[] = 'Age: '.implode(', ', array_map(fn ($k) => Catalog::AGE_CATEGORIES[$k], $f['age']));
        }
        if ($f['language'] ?? []) {
            $parts[] = 'Language: '.implode(', ', array_map(fn ($k) => Catalog::LANGUAGES[$k], $f['language']));
        }
        if ($f['office'] ?? null) {
            $parts[] = 'Office: '.$f['office'];
        }
        if (($f['channel'] ?? []) && count($f['channel']) === 1) {
            $parts[] = $f['channel'][0] === 'qr' ? 'Collected via QR code' : 'Collected on event tablets';
        }
        if ($f['from'] ?? null) {
            $parts[] = 'From '.$f['from'];
        }
        if ($f['to'] ?? null) {
            $parts[] = 'To '.$f['to'];
        }

        return $parts ? implode(' · ', $parts) : 'All submissions';
    }

    private function render(string $view, array $data, string $filename): Response
    {
        $defaults = (new ConfigVariables)->getDefaults();
        $fonts = (new FontVariables)->getDefaults();
        $tmp = storage_path('framework/cache/mpdf');
        is_dir($tmp) || mkdir($tmp, 0775, true);

        $mpdf = new Mpdf([
            'tempDir' => $tmp,
            'format' => 'A4',
            'margin_top' => 28,
            'margin_bottom' => 18,
            'margin_left' => 15,
            'margin_right' => 15,
            'fontDir' => array_merge($defaults['fontDir'], [resource_path('fonts')]),
            'fontdata' => $fonts['fontdata'] + [
                'notosans' => ['R' => 'NotoSans-Regular.ttf', 'B' => 'NotoSans-Bold.ttf'],
            ],
            'default_font' => 'notosans',
            // Tamil and Sinhala runs are detected automatically and set in mPDF's bundled FreeSerif and Kaputa Unicode
            // with OpenType shaping. (Noto Tamil/Sinhala use GDEF MarkGlyphSets, which mPDF cannot process.)
            'autoScriptToLang' => true,
            'autoLangToFont' => true,
        ]);
        $mpdf->SetTitle($data['title'].' – Digital Ambition 2027');
        $mpdf->SetAuthor('AI Horizon 2026 – Digital Ambition 2027 Feedback Management System');
        // PNG rendered losslessly from the official SVG (mPDF's SVG engine drops parts of the logo artwork).
        $logo = resource_path('brand/logo-horizontal-pdf.png');
        $mpdf->SetHTMLHeader('<table width="100%" style="border-bottom:0.6mm solid #FFB400;padding-bottom:2mm"><tr>'
            .'<td width="45mm"><img src="'.$logo.'" style="height:12mm"></td>'
            .'<td style="text-align:right;color:#00234C;font-size:8.5pt"><b>Digital Ambition 2027</b><br><span style="color:#5b6b80">'.e($data['title']).'</span></td>'
            .'</tr></table>');
        $mpdf->SetHTMLFooter('<table width="100%" style="font-size:7.5pt;color:#5b6b80;border-top:0.2mm solid #d5dbe3"><tr>'
            .'<td>AI Horizon 2026 · New minds. New dawn. New possibilities. · Confidential – authorised organisers only</td>'
            .'<td style="text-align:right">Page {PAGENO} of {nbpg}</td></tr></table>');
        $mpdf->WriteHTML(view($view, $data + ['logo' => $logo])->render());

        return response($mpdf->Output($filename, 'S'), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }
}
