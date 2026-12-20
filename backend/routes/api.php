<?php

use App\Enums\Locale;
use App\Http\Controllers\Api\AreaController;
use App\Http\Controllers\Api\ArticleController;
use App\Http\Controllers\Api\HealthController;
use App\Http\Controllers\Api\PageViewController;
use App\Http\Controllers\Api\ReviewController;
use App\Http\Controllers\Api\SurveyController;
use App\Http\Controllers\Api\WalkthroughController;
use App\Http\Middleware\EnsureReviewsEnabled;
use App\Http\Middleware\PruneExpiredCache;
use Illuminate\Support\Facades\Route;

Route::get('/health', HealthController::class)->name('health');

// Page views, sent by the site's own server only (see PageViewController).
Route::post('/internal/page-views', [PageViewController::class, 'store'])->name('internal.page-views');

// Public, read-only content. An unknown language or a malformed slug is a 404
// before any query runs. Rate limited per visitor (429 over the limit). Responses
// carry an ETag: a client that sends it back gets a 304 with no body while the
// content is unchanged. no_cache makes clients check every time, so a published or
// edited article shows up at once. Expired rate-limit counters are deleted after
// the response (PruneExpiredCache); not on /health, which must answer fast even
// with the database down.
Route::prefix('v1/{locale}')
    ->whereIn('locale', Locale::values())
    ->middleware(['throttle:content-api', 'cache.headers:public;no_cache;etag', PruneExpiredCache::class])
    ->name('v1.')
    ->group(function () {
        Route::get('/areas', [AreaController::class, 'index'])->name('areas.index');
        Route::get('/articles', [ArticleController::class, 'index'])->name('articles.index');
        // The next scheduled article, as a teaser: no slug and no text.
        Route::get('/upcoming', [ArticleController::class, 'upcoming'])->name('upcoming');
        Route::get('/articles/{slug}', [ArticleController::class, 'show'])
            ->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*')
            ->name('articles.show');
        Route::get('/walkthroughs', [WalkthroughController::class, 'index'])->name('walkthroughs.index');
        // The next scheduled walkthrough, as a teaser: no slug and no text.
        Route::get('/upcoming/walkthroughs', [WalkthroughController::class, 'upcoming'])->name('upcoming.walkthroughs');
        Route::get('/walkthroughs/{slug}', [WalkthroughController::class, 'show'])
            ->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*')
            ->name('walkthroughs.show');
        // Reviews: 404 while features.reviews is off (built on staging first).
        Route::middleware(EnsureReviewsEnabled::class)->group(function () {
            Route::get('/reviews', [ReviewController::class, 'index'])->name('reviews.index');
            // The next scheduled review, of any kind, as a teaser: no slug and no text.
            Route::get('/upcoming/reviews', [ReviewController::class, 'upcoming'])->name('upcoming.reviews');
            Route::get('/reviews/{slug}', [ReviewController::class, 'show'])
                ->where('slug', '[a-z0-9]+(?:-[a-z0-9]+)*')
                ->name('reviews.show');
        });
        // The survey readers are invited to, if any: data is null when there is none.
        Route::get('/survey', SurveyController::class)->name('survey');
    });
