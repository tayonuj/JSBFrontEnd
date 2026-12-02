<?php

use App\Http\Controllers\APIController;
use App\Http\Controllers\ContactMessageController;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    // Vue SPA entry point
    return view('welcome');
});

// if you still want /temp to work:
Route::get('/temp', function () {
    return view('welcome');
});

// SPA catch-alls for sub-routes if needed
Route::get('/jsb', fn() => view('welcome'));
Route::get('/blog', fn() => view('welcome'));
Route::get('/climate/project', fn() => view('welcome'));
Route::get('/climate/project/{any}', fn() => view('welcome'));
Route::get('/foodsecurity/{any}', fn() => view('welcome'));
Route::get('/contactus', fn() => view('welcome'));
Route::get('/project4', fn() => view('welcome'));
Route::get('/project5', fn() => view('welcome'));
Route::get('/jsb5', fn() => view('welcome'));
Route::post('/contactus/message', [ContactMessageController::class, 'store']);

// keep your existing GIS / dashboard routes if you still use them:
Route::get('/tourismsector/{any}', fn () => view('welcome'));
Route::get('/data_analysis/{any}', fn () => view('welcome'));
Route::get('/dashboard/{any}', fn () => view('welcome'));

Route::get('/login', function () {
    return view('login');
});
