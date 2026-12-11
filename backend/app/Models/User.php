<?php

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;

//To indicate which field is sensitive and which is not.
#[Fillable(['username', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]

class User extends Authenticatable{
    use HasFactory, Notifiable, HasUuids;

    protected function casts(): array{
        return [
            'email_verified_at' => 'datetime',
            //laravel uses the bcrypt driver by default
            'password' => 'hashed',
        ];
    }
}
