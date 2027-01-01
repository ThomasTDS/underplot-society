<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Http\Controllers\Controller;
use App\Http\Resources\AreaFilterResource;
use App\Models\Area;
use App\Models\ArticleTranslation;
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;

/**
 * Areas for the article filter: only those with at least one article visible in the
 * language, so a filter never leads to an empty list, each with how many are out.
 */
class AreaController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(Locale $locale): JsonResponse
    {
        // Out in this language: the same articles the list shows.
        $out = function (Builder $q) use ($locale): void {
            /** @var Builder<ArticleTranslation> $q */
            $q->visible()->inLocale($locale);
        };
        $areas = Area::query()
            ->whereHas('articles.translations', $out)
            ->withCount(['articles as published' => fn (Builder $q) => $q->whereHas('translations', $out)])
            ->with(['translations' => fn (HasMany $q) => $q->where('locale', $locale)])
            ->orderBy('position')
            ->orderBy('id')
            ->get()
            ->map(fn (Area $area) => AreaFilterResource::forLanguage($area))
            ->filter()
            ->values();

        return response()->json([
            'data' => $areas,
            'meta' => [
                /** How many articles are out in this language, with an area or without. */
                'published' => ArticleTranslation::query()->visible()->inLocale($locale)->count(),
            ],
        ]);
    }
}
