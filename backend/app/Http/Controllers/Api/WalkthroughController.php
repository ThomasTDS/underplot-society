<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListWalkthroughsRequest;
use App\Http\Resources\UpcomingWalkthroughResource;
use App\Http\Resources\WalkthroughResource;
use App\Http\Resources\WalkthroughSummaryResource;
use App\Models\WalkthroughTranslation;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;

/**
 * Read-only access to published walkthroughs, the same way as articles: drafts never
 * leave this controller, and scheduled translations only as the "coming soon" teaser.
 */
class WalkthroughController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(ListWalkthroughsRequest $request, Locale $locale): JsonResponse
    {
        $page = $this->visibleIn($locale)
            ->orderByDesc('published_at')
            ->orderByDesc('id')
            ->paginate(perPage: $request->perPage(), page: $request->page());

        return response()->json([
            'data' => WalkthroughSummaryResource::collection($page->items()),
            'meta' => [
                'current_page' => $page->currentPage(),
                'last_page' => $page->lastPage(),
                'per_page' => $page->perPage(),
                'total' => $page->total(),
            ],
        ]);
    }

    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function show(Locale $locale, string $slug): WalkthroughResource
    {
        $translation = $this->visibleIn($locale)
            ->where('slug', $slug)
            ->with(['walkthrough.translations' => fn (HasMany $q) => $q->visible()])
            ->firstOrFail();

        return new WalkthroughResource($translation);
    }

    /**
     * The next walkthroughs scheduled in this language, as teasers for the home page's
     * "coming soon" card, with no slug and no text. Only the earliest release time
     * counts, in alphabetical order of title. Empty when nothing is scheduled.
     */
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function upcoming(Locale $locale): JsonResponse
    {
        $scheduled = fn () => WalkthroughTranslation::query()
            ->inLocale($locale)
            ->where('status', PublicationStatus::Published)
            ->where('published_at', '>', now());

        $next = $scheduled()->min('published_at');

        $due = $next === null ? collect() : $scheduled()
            ->where('published_at', $next)
            ->with(['walkthrough.cover.translations' => fn (HasMany $q) => $q->where('locale', $locale)])
            ->orderByRaw('lower(title)')
            ->orderBy('id')
            ->limit(12)
            ->get();

        return response()->json([
            'data' => UpcomingWalkthroughResource::collection($due),
        ]);
    }

    /**
     * Visible translations in one language, with the cover's alternative text in that
     * same language.
     *
     * @return Builder<WalkthroughTranslation>
     */
    private function visibleIn(Locale $language): Builder
    {
        return WalkthroughTranslation::query()
            ->visible()
            ->inLocale($language)
            ->with(['walkthrough.cover.translations' => fn (HasMany $q) => $q->where('locale', $language)]);
    }
}
