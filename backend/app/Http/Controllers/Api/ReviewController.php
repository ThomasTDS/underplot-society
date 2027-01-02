<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListReviewsRequest;
use App\Http\Resources\ReviewResource;
use App\Http\Resources\ReviewSummaryResource;
use App\Http\Resources\UpcomingReviewResource;
use App\Models\ReviewTranslation;
use App\Support\ListPage;
use App\Support\TextSearch;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;

/**
 * Read-only access to published reviews, the same way as walkthroughs: drafts never
 * leave this controller, and scheduled translations only as the "coming soon" teaser.
 */
class ReviewController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(ListReviewsRequest $request, Locale $locale): JsonResponse
    {
        $categories = $request->categories();

        $query = $this->visibleIn($locale)
            ->when($categories !== [], fn (Builder $q) => $q->whereHas('review', fn (Builder $r) => $r->whereIn('category', $categories)))
            ->when($request->search(), fn (Builder $query, string $term) => TextSearch::apply($query, $term, ['title', 'summary', 'verdict', 'body']))
            ->orderByDesc('published_at')
            ->orderByDesc('id');
        $page = ListPage::of($query, $request->page(), $request->perPage(), $request->first());

        return response()->json([
            'data' => ReviewSummaryResource::collection($page->items),
            'meta' => [
                'current_page' => $page->currentPage,
                'last_page' => $page->lastPage,
                'per_page' => $page->perPage,
                'total' => $page->total,
                /**
                 * Every kind, in order, with how many reviews of it are out in this
                 * language and whether one is scheduled. The site lists a kind only
                 * once it has either.
                 *
                 * @var list<array{category: string, published: int, scheduled: bool}>
                 */
                'categories' => $this->categories($locale),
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
     * The next review scheduled in this language, of any kind, as a teaser for the
     * "coming soon" card: no slug, no verdict, no text and no date. Null when none is.
     */
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function upcoming(Locale $locale): JsonResponse
    {
        $next = $this->scheduledIn($locale)
            ->with(['review.cover.translations' => fn (HasMany $q) => $q->where('locale', $locale)])
            ->orderBy('published_at')
            ->orderBy('id')
            ->first();

        return response()->json([
            'data' => $next === null ? null : new UpcomingReviewResource($next),
        ]);
    }

    /**
     * @return list<array{category: string, published: int, scheduled: bool}>
     */
    private function categories(Locale $locale): array
    {
        $count = fn (Builder $query) => $query
            ->join('reviews', 'reviews.id', '=', 'review_translations.review_id')
            ->groupBy('reviews.category')
            ->selectRaw('reviews.category, count(*) as total')
            ->pluck('total', 'category');

        $published = $count(ReviewTranslation::query()->visible()->inLocale($locale));
        $scheduled = $count($this->scheduledIn($locale));

        return array_map(fn (ReviewCategory $c) => [
            'category' => $c->value,
            'published' => (int) ($published[$c->value] ?? 0),
            'scheduled' => (int) ($scheduled[$c->value] ?? 0) > 0,
        ], ReviewCategory::cases());
    }

    /**
     * @return Builder<ReviewTranslation>
     */
    private function scheduledIn(Locale $locale): Builder
    {
        return ReviewTranslation::query()
            ->inLocale($locale)
            ->where('status', PublicationStatus::Published)
            ->where('published_at', '>', now());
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
