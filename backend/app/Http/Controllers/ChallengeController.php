<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Models\Challenge;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;

class ChallengeController extends Controller
{
    public function categories(): JsonResponse
    {
        $categories = Category::query()
            ->withCount(['challenges' => fn ($q) => $q->where('is_published',true)])
            ->orderBy('name')
            ->get(['id','name','slug','description']);

        return response()->json([
            'categories' => $categories,
        ]);
    }

    public function index(): JsonResponse
    {
        $challenges = Challenge::query()
            ->with('category:id,name,slug')
            ->where('is_published',true)
            ->orderBy('points')
            ->orderBy('created_at')
            ->get([
                'id',
                'category_id',
                'title',
                'slug',
                'difficulty',
                'points',
                'summary',
            ]);

        return response()->json([
            'challenges' => $challenges,
        ]);
    }

    public function show(string $identifier): JsonResponse
    {
        $query = Challenge::query()
            ->with('category:id,name,slug')
            ->where('is_published',true);

        $challenge = Str::isUuid($identifier)
            ? $query->where('id',$identifier)->first()
            : $query->where('slug',$identifier)->first();

        if (!$challenge) {
            return response()->json([
                'message' => 'Challenge not found.',
            ],404);
        }

        return response()->json([
            'challenge' => $challenge,
        ]);
    }
}
