<?php

namespace Tests\Feature\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\Area;
use App\Models\AreaTranslation;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Models\Media;
use App\Models\MediaTranslation;
use App\Models\Review;
use App\Models\ReviewTranslation;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/**
 * Each list in the API asks the database the same number of questions whatever its
 * length: one query per item (an N+1, a relation read card by card) would make a long
 * list slow, and fails here first. Every item has its area, cover and alternative
 * text, the relations a list reads.
 */
class QueryCountTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        config(['features.reviews' => true]);
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function lists(): iterable
    {
        yield 'articles' => ['/api/v1/en/articles', 'article'];
        yield 'upcoming articles' => ['/api/v1/en/upcoming', 'upcoming article'];
        yield 'areas' => ['/api/v1/en/areas', 'article'];
        yield 'walkthroughs' => ['/api/v1/en/walkthroughs', 'walkthrough'];
        yield 'upcoming walkthroughs' => ['/api/v1/en/upcoming/walkthroughs', 'upcoming walkthrough'];
        yield 'reviews' => ['/api/v1/en/reviews', 'review'];
        yield 'upcoming reviews' => ['/api/v1/en/upcoming/reviews', 'upcoming review'];
    }

    #[DataProvider('lists')]
    public function test_a_list_costs_the_same_queries_with_one_item_or_ten(string $url, string $kind): void
    {
        $this->make($kind, 1);
        $one = $this->queriesFor($url);

        $this->make($kind, 9);
        $ten = $this->queriesFor($url);

        $this->assertSame($one, $ten, "{$url}: {$one} queries with one item, {$ten} with ten");
    }

    private function queriesFor(string $url): int
    {
        Cache::flush();
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->getJson($url)->assertOk();
        DB::disableQueryLog();

        return count(DB::getQueryLog());
    }

    private function make(string $kind, int $count): void
    {
        $upcoming = str_starts_with($kind, 'upcoming');
        $state = $upcoming
            ? ['status' => PublicationStatus::Published, 'published_at' => now()->addDay()]
            : ['status' => PublicationStatus::Published, 'published_at' => now()->subDay()];

        for ($i = 0; $i < $count; $i++) {
            match (str_replace('upcoming ', '', $kind)) {
                'article' => ArticleTranslation::factory()->for(Article::factory()->for($this->area())->for($this->cover(), 'cover'))->create($state),
                'walkthrough' => WalkthroughTranslation::factory()->for(Walkthrough::factory()->for($this->cover(), 'cover'))->create($state),
                'review' => ReviewTranslation::factory()->for(Review::factory()->for($this->cover(), 'cover'))->create($state),
                default => throw new \LogicException("Unknown kind: {$kind}"),
            };
        }
    }

    private function area(): Area
    {
        $area = Area::factory()->create();
        AreaTranslation::factory()->for($area)->create(['locale' => Locale::En]);

        return $area;
    }

    private function cover(): Media
    {
        $media = Media::factory()->create(['width' => 1200, 'height' => 750]);
        MediaTranslation::factory()->for($media)->create(['locale' => Locale::En]);

        return $media;
    }
}
