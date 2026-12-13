<?php

namespace Tests\Feature\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\AreaTranslation;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Models\Media;
use App\Models\MediaTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * The home page's "coming soon" card: the next scheduled articles, as teasers.
 */
class UpcomingApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
    }

    public function test_nothing_scheduled_is_an_empty_list(): void
    {
        $this->translation('out', 'Out', now()->subDay());

        $this->getJson('/api/v1/en/upcoming')->assertOk()->assertExactJson(['data' => []]);
    }

    public function test_only_the_earliest_release_counts(): void
    {
        $this->translation('later', 'Later', now()->addDays(3));
        $this->translation('next', 'Next', now()->addDay());
        $this->translation('out', 'Out', now()->subDay());
        $this->translation('draft', 'Draft', now()->addHour(), PublicationStatus::Draft);

        $this->getJson('/api/v1/en/upcoming')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Next')
            ->assertJsonPath('data.0.published_at', now()->addDay()->toIso8601String());
    }

    public function test_the_same_day_goes_by_time_and_the_same_time_by_title(): void
    {
        $at = now()->addDay()->setTime(18, 0);
        $this->translation('evening', 'Evening', $at->copy()->addHours(2));
        $this->translation('zebra', 'zebra', $at);
        $this->translation('apple', 'Apple', $at);
        $this->translation('mango', 'Mango', $at);

        $this->getJson('/api/v1/en/upcoming')
            ->assertOk()
            ->assertJsonPath('data.*.title', ['Apple', 'Mango', 'zebra']);
    }

    public function test_once_out_it_leaves_and_the_next_one_takes_its_place(): void
    {
        $this->translation('first', 'First', now()->addHour());
        $this->translation('second', 'Second', now()->addDays(2));

        $this->getJson('/api/v1/en/upcoming')->assertJsonPath('data.*.title', ['First']);

        $this->travel(2)->hours();

        $this->getJson('/api/v1/en/upcoming')->assertJsonPath('data.*.title', ['Second']);
        $this->getJson('/api/v1/en/articles')->assertJsonPath('data.*.slug', ['first']);
    }

    public function test_a_teaser_cannot_be_read_early(): void
    {
        $this->translation('secret-slug', 'Coming', now()->addDay(), attributes: ['body' => 'The whole text', 'summary' => 'A summary']);

        $response = $this->getJson('/api/v1/en/upcoming')->assertOk();

        $this->assertSame(
            ['number', 'locale', 'title', 'summary', 'published_at', 'area', 'cover'],
            array_keys($response->json('data.0')),
        );
        $content = $response->getContent();
        $this->assertIsString($content);
        $this->assertStringNotContainsString('secret-slug', $content);
        $this->assertStringNotContainsString('The whole text', $content);
        $this->getJson('/api/v1/en/articles/secret-slug')->assertNotFound();
        $this->getJson('/api/v1/en/articles')->assertJsonPath('meta.total', 0);
    }

    public function test_it_comes_in_the_requested_language_with_its_area_cover_and_number(): void
    {
        $area = AreaTranslation::factory()->create(['locale' => Locale::Es, 'name' => 'Tecnología', 'slug' => 'tecnologia'])->area;
        $cover = Media::factory()->create(['path' => 'media/next.webp', 'width' => 1200, 'height' => 750]);
        MediaTranslation::factory()->for($cover)->create(['locale' => Locale::Es, 'alt_text' => 'Un fantasma']);
        $article = Article::factory()->for($area)->for($cover, 'cover')->create(['number' => 4]);
        $this->translation('next', 'Next', now()->addDay(), article: $article);
        $this->translation('siguiente', 'Siguiente', now()->addDay(), article: $article, locale: Locale::Es);

        $this->getJson('/api/v1/es/upcoming')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', 'Siguiente')
            ->assertJsonPath('data.0.locale', 'es')
            ->assertJsonPath('data.0.number', 4)
            ->assertJsonPath('data.0.area.name', 'Tecnología')
            ->assertJsonPath('data.0.cover.alt', 'Un fantasma');
    }

    public function test_an_unknown_language_is_a_404(): void
    {
        $this->getJson('/api/v1/fr/upcoming')->assertNotFound();
    }

    /**
     * @param  array<string, mixed>  $attributes
     */
    private function translation(
        string $slug,
        string $title,
        mixed $publishedAt,
        PublicationStatus $status = PublicationStatus::Published,
        ?Article $article = null,
        Locale $locale = Locale::En,
        array $attributes = [],
    ): ArticleTranslation {
        return ArticleTranslation::factory()
            ->for($article ?? Article::factory())
            ->create([
                'slug' => $slug,
                'title' => $title,
                'locale' => $locale,
                'status' => $status,
                'published_at' => $publishedAt,
            ] + $attributes);
    }
}
