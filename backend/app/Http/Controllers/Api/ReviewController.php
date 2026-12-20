<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListReviewsRequest;
use App\Http\Resources\ReviewResource;
use App\Http\Resources\ReviewSummaryResource;
use App\Models\ReviewTranslation;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;

/**
 * Read-only access to published reviews, the same way as walkthroughs: drafts and
 * scheduled translations never leave this controller.
 */
class ReviewController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(ListReviewsRequest $request, Locale $locale): JsonResponse
    {
        $category = $request->category();

        $page = $this->visibleIn($locale)
            ->when($category, fn (Builder $q) => $q->whereHas('review', fn (Builder $r) => $r->where('category', $category)))
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->paginate(perPage: $request->perPage(), page: $request->page());

        return response()->json([
            'data' => ReviewSummaryResource::collection($page->items()),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function show(Locale $locale, string $slug): ReviewResource
    {
        $translation = $this->visibleIn($locale)
            ->where('slug', $slug)
            ->with(['review.translations' => fn (HasMany $q) => $q->visible()])
            ->firstOrFail();

        return new ReviewResource($translation);
    }

    /**
     * Visible translations in one language, with the cover's alternative text in that
     * same language.
     *
     * @return Builder<ReviewTranslation>
     */
    private function visibleIn(Locale $language): Builder
    {
        return ReviewTranslation::query()
            ->visible()
            ->inLocale($language)
            ->with(['review.cover.translations' => fn (HasMany $q) => $q->where('locale', $language)]);
    }
}
