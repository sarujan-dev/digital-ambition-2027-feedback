<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void {}

    public function boot(): void
    {
        if ($this->app->environment('production') && config('app.force_https')) {
            URL::forceScheme('https');
        }

        // Rate-limiter keys live only in the cache for the window; IP addresses are never written to the database.
        RateLimiter::for('public', fn (Request $r) => Limit::perMinute(240)->by('pub:'.($r->header('X-Device-Token') ? hash('sha256', $r->header('X-Device-Token')) : $r->ip())));
        RateLimiter::for('submissions', fn (Request $r) => Limit::perMinute(20)->by('sub:'.hash('sha256', (string) $r->header('X-Device-Token'))));
        RateLimiter::for('pairing', fn (Request $r) => Limit::perMinute(10)->by('pair:'.$r->ip()));
        RateLimiter::for('admin-login', fn (Request $r) => Limit::perMinute(20)->by('login:'.$r->ip()));
        RateLimiter::for('admin', fn (Request $r) => Limit::perMinute(600)->by('admin:'.($r->user()?->id ?? $r->ip())));
    }
}
