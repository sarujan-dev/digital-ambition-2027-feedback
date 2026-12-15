<?php

use Illuminate\Support\Facades\Route;

/*
| The React single-page app (audience + admin portals) is built into public/app by `npm run build`
| in ../frontend. Every non-API path returns its index.html; React Router handles the rest.
*/
Route::fallback(function () {
    $index = public_path('app/index.html');
    abort_unless(is_file($index), 404, 'Frontend not built. Run `npm run build` in the frontend folder.');

    return response()->file($index, ['Cache-Control' => 'no-cache']);
});
