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
use App\Support\ListPage;
use App\Support\TextSearch;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Read-only access to published walkthroughs, the same way as articles: drafts never
 * leave this controller, and scheduled translations only as the "coming soon" teaser.
 */
class WalkthroughController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(ListWalkthroughsRequest $request, Locale $locale): JsonResponse
    {
        $platforms = $this->platforms($locale);
        $names = [];
        foreach ($request->platforms() as $slug) {
            $platform = collect($platforms)->firstWhere('slug', $slug);
            if ($platform === null) {
                throw ValidationException::withMessages(['platform' => 'Unknown platform in this language.']);
            }
            $names[] = $platform['name'];
        }

        $query = $this->visibleIn($locale)
            ->when($names !== [], fn (Builder $q) => $q->whereHas('walkthrough', fn (Builder $w) => $w->whereIn('platform', $names)))
            ->when($request->search(), fn (Builder $query, string $term) => TextSearch::apply($query, $term, ['title', 'summary', 'body']))
            ->orderByDesc('published_at')
            ->orderByDesc('id');
        $page = ListPage::of($query, $request->page(), $request->perPage(), $request->first());

        return response()->json([
            'data' => WalkthroughSummaryResource::collection($page->items),
            'meta' => [
                'current_page' => $page->currentPage,
                'last_page' => $page->lastPage,
                'per_page' => $page->perPage,
                'total' => $page->total,
                /**
                 * Every platform with a walkthrough out in this language, in alphabetical
                 * order, with how many: what the list can be filtered by.
                 */
                'platforms' => $platforms,
                /** How many walkthroughs are out in this language, whatever the filter. */
                'published' => WalkthroughTranslation::query()->visible()->inLocale($locale)->count(),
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
     * @return list<array{slug: string, name: string, published: int}>
     */
    private function platforms(Locale $locale): array
    {
        $counts = WalkthroughTranslation::query()
            ->visible()
            ->inLocale($locale)
            ->join('walkthroughs', 'walkthroughs.id', '=', 'walkthrough_translations.walkthrough_id')
            ->whereNotNull('walkthroughs.platform')
            ->groupBy('walkthroughs.platform')
            ->orderBy('walkthroughs.platform')
            ->selectRaw('walkthroughs.platform, count(*) as total')
            ->pluck('total', 'platform');

        $platforms = [];
        foreach ($counts as $name => $total) {
            $platforms[] = ['slug' => Str::slug((string) $name), 'name' => (string) $name, 'published' => (int) $total];
        }

        return $platforms;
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
