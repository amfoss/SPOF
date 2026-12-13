<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;


class Challenge extends Model
{
    use HasFactory,HasUuids;

    protected $fillable = [
        'category_id',
        'title',
        'slug',
        'difficulty',
        'points',
        'summary',
        'description',
        'requirements',
        'is_published',
    ];

    protected function casts(): array{
        return [
            'points' => 'integer',
            'requirements' => 'array',
            'is_published' => 'boolean',
        ];
    }

    public function category(): BelongsTo{
        return $this->belongsTo(Category::class);
    }
}
