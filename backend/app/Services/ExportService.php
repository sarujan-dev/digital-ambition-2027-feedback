<?php

namespace App\Services;

use App\Models\FeedbackSubmission;
use App\Models\Question;
use App\Support\Catalog;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ExportService
{
    public function __construct(private AnalyticsService $analytics) {}

    /** Columns for every question key ever asked, ordered as in the newest questionnaire. */
    private function questionColumns(): array
    {
        return Question::query()
            ->join('questionnaire_versions as v', 'v.id', '=', 'questions.questionnaire_version_id')
            ->orderByDesc('v.version_number')->orderBy('questions.display_order')
            ->get(['questions.question_key', 'questions.question_text'])
            ->unique('question_key')->pluck('question_text', 'question_key')->all();
    }

    public function header(): array
    {
        $base = ['Reference', 'Submitted at', 'Full name', 'Participant category', 'Government office', 'Age category',
            'Preferred language', 'Under 18', 'Source', 'Tablet', 'Questionnaire version', 'Overall rating', 'Support level'];
        $q = [];
        foreach ($this->questionColumns() as $key => $text) {
            $q[] = $text;
        }

        return array_merge($base, $q);
    }

    /** @return \Generator<int, array> one row per submission */
    public function rows(array $filters): \Generator
    {
        $columns = array_keys($this->questionColumns());
        $support = $this->analytics->supportLabels();
        $query = $this->analytics->query($filters)->with(['tablet:id,device_code', 'version:id,version_number', 'answers:id,submission_id,question_key,answer_display_snapshot']);

        foreach ($query->lazyById(200) as $s) {
            $answers = $s->answers->pluck('answer_display_snapshot', 'question_key');
            $row = [
                $s->reference_number,
                $s->submitted_at->format('Y-m-d H:i:s'),
                $s->full_name,
                Catalog::label(Catalog::CATEGORIES, $s->participant_category),
                $s->government_office ?? '',
                Catalog::label(Catalog::AGE_CATEGORIES, $s->age_category),
                Catalog::label(Catalog::LANGUAGES, $s->preferred_language),
                $s->is_minor ? 'Yes' : 'No',
                $s->channel === 'qr' ? 'QR code (own phone)' : 'Event tablet',
                $s->tablet?->device_code ?? '',
                $s->version?->version_number ?? '',
                $s->overall_rating ?? '',
                $s->support_level ? ($support[$s->support_level] ?? $s->support_level) : '',
            ];
            foreach ($columns as $key) {
                $row[] = $answers[$key] ?? '';
            }
            yield $row;
        }
    }

    /** Neutralises spreadsheet formula injection (cells beginning with = + - @ or control characters). */
    public static function safeCell(mixed $v): mixed
    {
        if (is_string($v) && $v !== '' && preg_match('/^[=+\-@\t\r]/', $v)) {
            return "'".$v;
        }

        return $v;
    }

    public function csv(array $filters, string $filename): StreamedResponse
    {
        return response()->streamDownload(function () use ($filters) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows Tamil and Sinhala correctly
            fputcsv($out, $this->header(), escape: '');
            foreach ($this->rows($filters) as $row) {
                fputcsv($out, array_map([self::class, 'safeCell'], $row), escape: '');
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function submissionsXlsx(array $filters, string $filename): StreamedResponse
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Submissions');
        $sheet->fromArray($this->header(), null, 'A1');
        $r = 2;
        foreach ($this->rows($filters) as $row) {
            $sheet->fromArray(array_map([self::class, 'safeCell'], $row), null, 'A'.$r++, true);
        }
        $this->styleHeader($sheet, count($this->header()));
        $this->addAboutSheet($book, 'All submissions', $filters, $r - 2);

        return $this->download($book, $filename);
    }

    public function institutionsXlsx(array $filters, string $filename): StreamedResponse
    {
        $book = new Spreadsheet;
        $sheet = $book->getActiveSheet()->setTitle('Institutions');
        $header = ['Government office / institution', 'Name variants grouped', 'Participants', 'Average overall rating (1–5)',
            'Supporters (%)', 'Top challenges', 'Top initiatives', 'Top AI concerns'];
        $sheet->fromArray($header, null, 'A1');
        $f = array_merge($filters, ['category' => ['government']]);
        $r = 2;
        foreach ($this->analytics->offices($f) as $o) {
            $of = array_merge($f, ['office' => $o['name']]);
            $s = $this->analytics->summary($of);
            $top = fn ($key) => collect($this->analytics->choiceCounts($key, $of, true)['items'])
                ->where('count', '>', 0)->take(3)->map(fn ($i) => "{$i['label']} ({$i['count']})")->implode('; ');
            $sheet->fromArray(array_map([self::class, 'safeCell'], [
                $o['name'], implode(' | ', $o['variants']), $o['count'], $s['average_overall_rating'] ?? '', $s['supporters_pct'] ?? '',
                $top(Catalog::KEY_CHALLENGES), $top(Catalog::KEY_INITIATIVES), $top(Catalog::KEY_AI_CONCERNS),
            ]), null, 'A'.$r++, true);
        }
        $this->styleHeader($sheet, count($header));
        $this->addAboutSheet($book, 'Government institution summary – internal, do not publish office rankings without authorisation', $f, $r - 2);

        return $this->download($book, $filename);
    }

    private function styleHeader($sheet, int $cols): void
    {
        $last = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($cols);
        $style = $sheet->getStyle("A1:{$last}1");
        $style->getFont()->setBold(true)->getColor()->setARGB('FFFFFFFF');
        $style->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setARGB('FF00234C');
        $style->getAlignment()->setWrapText(true)->setVertical('top');
        $sheet->freezePane('A2');
        $sheet->setAutoFilter("A1:{$last}".max(1, $sheet->getHighestRow()));
        for ($i = 1; $i <= $cols; $i++) {
            $sheet->getColumnDimension(\PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($i))->setWidth($i <= 12 ? 20 : 45);
        }
    }

    private function addAboutSheet(Spreadsheet $book, string $title, array $filters, int $rows): void
    {
        $about = $book->createSheet()->setTitle('About');
        $active = array_filter($filters, fn ($v) => $v !== null && $v !== []);
        $about->fromArray([
            ['AI Horizon 2026 – Digital Ambition 2027 Public Consultation'],
            [$title],
            ['Generated', now()->format('Y-m-d H:i')],
            ['Rows', $rows],
            ['Filters', $active ? json_encode($active, JSON_UNESCAPED_UNICODE) : 'None'],
            ['Confidential', 'Contains participant information. Authorised organisers only.'],
        ]);
        $about->getStyle('A1')->getFont()->setBold(true)->setSize(14);
        $about->getColumnDimension('A')->setWidth(22);
        $about->getColumnDimension('B')->setWidth(80);
        $book->setActiveSheetIndex(0);
    }

    private function download(Spreadsheet $book, string $filename): StreamedResponse
    {
        return response()->streamDownload(function () use ($book) {
            (new Xlsx($book))->save('php://output');
        }, $filename, ['Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']);
    }
}
