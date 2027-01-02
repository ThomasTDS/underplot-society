<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\ListArticlesRequest;
use App\Http\Resources\ArticleResource;
use App\Http\Resources\ArticleSummaryResource;
use App\Http\Resources\UpcomingArticleResource;
use App\Models\ArticleTranslation;
use App\Support\ListPage;
use App\Support\TextSearch;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Http\JsonResponse;

/**
 * Read-only access to published articles. Drafts never leave this controller, and
 * scheduled translations only as the "coming soon" teaser (upcoming): every other
 * query goes through ArticleTranslation::visible().
 */
class ArticleController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function index(ListArticlesRequest $request, Locale $locale): JsonResponse
    {
        $query = $this->visibleIn($locale)
            ->when($request->areas(), fn (Builder $query, array $areas) => $query->whereHas(
                'article.area.translations',
                fn (Builder $q) => $q->where('locale', $locale)->whereIn('slug', $areas),
            ))
            ->when($request->search(), fn (Builder $query, string $term) => TextSearch::apply($query, $term, ['title', 'summary', 'body']))
            ->orderByDesc('published_at')
            ->orderByDesc('id');
        $page = ListPage::of($query, $request->page(), $request->perPage(), $request->first());

        return response()->json([
            'data' => ArticleSummaryResource::collection($page->items),
            'meta' => [
                'current_page' => $page->currentPage,
                'last_page' => $page->lastPage,
                'per_page' => $page->perPage,
                'total' => $page->total,
            ],
        ]);
    }

    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function show(Locale $locale, string $slug): ArticleResource
    {
        $translation = $this->visibleIn($locale)
            ->where('slug', $slug)
            ->with(['article.translations' => fn (HasMany $q) => $q->visible()])
            ->firstOrFail();

        return new ArticleResource($translation);
    }

    /**
     * The next articles scheduled in this language, as teasers for the home page's
     * "coming soon" card: number, area, cover, title, summary and release time, but no
     * slug and no text, so nothing can be read before it is out. Only the earliest
     * release time counts: the articles due then, in alphabetical order of title (the
     * card rotates among them). Empty when nothing is scheduled.
     */
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function upcoming(Locale $locale): JsonResponse
    {
        $scheduled = fn () => ArticleTranslation::query()
            ->inLocale($locale)
            ->where('status', PublicationStatus::Published)
            ->where('published_at', '>', now());

        $next = $scheduled()->min('published_at');
        $sameLanguage = fn (HasMany $q) => $q->where('locale', $locale);

        $due = $next === null ? collect() : $scheduled()
            ->where('published_at', $next)
            ->with([
                'article.area.translations' => $sameLanguage,
                'article.cover.translations' => $sameLanguage,
            ])
            ->orderByRaw('lower(title)')
            ->orderBy('id')
            ->limit(12)
            ->get();

        return response()->json([
            'data' => UpcomingArticleResource::collection($due),
        ]);
    }

    /**
     * Visible translations in one language, with the area name and the cover's
     * alternative text in that same language.
     *
     * @return Builder<ArticleTranslation>
     */
    private function visibleIn(Locale $language): Builder
    {
        $sameLanguage = fn (HasMany $q) => $q->where('locale', $language);

        return ArticleTranslation::query()
            ->visible()
            ->inLocale($language)
            ->with([
                'article.area.translations' => $sameLanguage,
                'article.cover.translations' => $sameLanguage,
            ]);
    }
}
