<?php

namespace App\Console\Commands;

use App\Models\Admin;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rules\Password;

/** Creates an organiser account. Credentials are entered interactively and are never stored in source code. */
class CreateAdmin extends Command
{
    protected $signature = 'admin:create {--name=} {--email=} {--password-stdin : Read the password from standard input (for automation)}';

    protected $description = 'Create an administrator (organiser) account';

    public function handle(): int
    {
        $name = $this->option('name') ?: $this->ask('Full name');
        $email = $this->option('email') ?: $this->ask('Email address');
        if ($this->option('password-stdin')) {
            $password = trim((string) fgets(STDIN));
        } else {
            $password = $this->secret('Password (min 10 characters, letters and numbers)');
            if ($password !== $this->secret('Confirm password')) {
                $this->error('Passwords do not match.');

                return self::FAILURE;
            }
        }

        $v = Validator::make(compact('name', 'email', 'password'), [
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:190', 'unique:admins,email'],
            'password' => ['required', Password::min(10)->letters()->numbers()],
        ]);
        if ($v->fails()) {
            foreach ($v->errors()->all() as $e) {
                $this->error($e);
            }

            return self::FAILURE;
        }

        Admin::create(compact('name', 'email', 'password'));
        $this->info("Administrator {$email} created. Sign in at /admin/login.");

        return self::SUCCESS;
    }
}
