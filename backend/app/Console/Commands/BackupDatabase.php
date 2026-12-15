<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Symfony\Component\Process\Process;

/** Writes a compressed database dump to storage/app/backups and prunes old ones. Schedule it (see docs/DEPLOYMENT.md). */
class BackupDatabase extends Command
{
    protected $signature = 'db:backup {--keep=48 : Number of backups to keep}';

    protected $description = 'Back up the feedback database';

    public function handle(): int
    {
        $dir = storage_path('app/backups');
        is_dir($dir) || mkdir($dir, 0700, true);
        $conn = config('database.default');
        $cfg = config("database.connections.{$conn}");
        $stamp = now()->format('Ymd-His');

        if ($cfg['driver'] === 'sqlite') {
            $file = "{$dir}/feedback-{$stamp}.sqlite.gz";
            file_put_contents($file, gzencode(file_get_contents($cfg['database']), 9));
        } elseif (in_array($cfg['driver'], ['mysql', 'mariadb'], true)) {
            $file = "{$dir}/feedback-{$stamp}.sql.gz";
            $process = new Process([
                'mysqldump', '--single-transaction', '--routines', '--default-character-set=utf8mb4',
                '-h', $cfg['host'], '-P', (string) $cfg['port'], '-u', $cfg['username'], $cfg['database'],
            ], null, ['MYSQL_PWD' => (string) $cfg['password']], null, 600);
            $process->run();
            if (! $process->isSuccessful()) {
                $this->error('mysqldump failed: '.$process->getErrorOutput());

                return self::FAILURE;
            }
            file_put_contents($file, gzencode($process->getOutput(), 9));
        } else {
            $this->error("Unsupported driver {$cfg['driver']}.");

            return self::FAILURE;
        }
        chmod($file, 0600);

        $files = glob("{$dir}/feedback-*.gz");
        rsort($files);
        foreach (array_slice($files, (int) $this->option('keep')) as $old) {
            unlink($old);
        }
        $this->info("Backup written to {$file}");

        return self::SUCCESS;
    }
}
