<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ChallengeController;
use Illuminate\Support\Facades\Route;

Route::post('/register',[AuthController::class,'register']);
Route::post('/login',[AuthController::class,'login']);

Route::get('/categories',[ChallengeController::class,'categories']);
Route::get('/challenges',[ChallengeController::class,'index']);
Route::get('/challenges/{identifier}',[ChallengeController::class,'show']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user',[AuthController::class,'user']);
    Route::post('/logout',[AuthController::class,'logout']);
});
