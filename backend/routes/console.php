<?php

use Illuminate\Support\Facades\Schedule;

// Hourly backups during the event; run `php artisan schedule:work` or add the cron entry from docs/DEPLOYMENT.md.
Schedule::command('db:backup')->hourly()->withoutOverlapping();
