<?php

namespace Database\Seeders;

use App\Models\QuestionnaireVersion;
use App\Services\QuestionnaireService;
use Illuminate\Database\Seeder;

/**
 * Seeds reference data only: the Digital Ambition 2027 questionnaire (English, Tamil, Sinhala).
 * It creates no participants, submissions or administrator accounts.
 * Create the first administrator with: php artisan admin:create
 */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        if (QuestionnaireVersion::exists()) {
            $this->command?->info('Questionnaire already present; skipping.');

            return;
        }
        app(QuestionnaireService::class)->importFromFile(resource_path('questionnaire/questionnaire.json'));
        $this->command?->info('Questionnaire version 1 imported.');
    }
}
