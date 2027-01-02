<?php

namespace Tests\Feature\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Models\Review;
use App\Models\ReviewTranslation;
use App\Models\WalkthroughTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ReviewsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
        config(['features.reviews' => true]);
    }

    public function test_the_list_has_only_visible_reviews_newest_first_and_counts_every_kind(): void
    {
        $this->published('older', now()->subDays(3));
        $this->published('newer', now()->subDay(), ReviewCategory::CardGames, ['game' => 'Magic: The Gathering']);
        ReviewTranslation::factory()->create(['slug' => 'draft']);
        $this->published('scheduled', now()->addDay(), ReviewCategory::TabletopRpg);
        ReviewTranslation::factory()->published()->create(['slug' => 'portugues', 'locale' => Locale::PtBr]);

        $this->getJson('/api/v1/en/reviews')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.slug', 'newer')
            ->assertJsonPath('data.0.category', 'card-games')
            ->assertJsonPath('data.0.facts.game', 'Magic: The Gathering')
            ->assertJsonPath('data.0.verdict', 'A sample verdict in one sentence.')
            ->assertJsonPath('data.1.slug', 'older')
            ->assertJsonPath('meta.categories', [
                ['category' => 'videogames', 'published' => 1, 'scheduled' => false],
                ['category' => 'card-games', 'published' => 1, 'scheduled' => false],
                ['category' => 'tabletop-rpg', 'published' => 0, 'scheduled' => true],
            ])
            ->assertJsonMissingPath('data.0.body');
    }

    public function test_the_list_is_filtered_by_kind(): void
    {
        $this->published('a-game', now()->subDay());
        $this->published('a-card-game', now()->subDay(), ReviewCategory::CardGames);
        $this->published('an-rpg', now()->subDay(), ReviewCategory::TabletopRpg);

        $this->getJson('/api/v1/en/reviews?category=tabletop-rpg')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.slug', 'an-rpg');
        $this->getJson('/api/v1/en/reviews?category=movies')->assertUnprocessable();
        $this->getJson('/api/v1/en/reviews?per_page=51')->assertUnprocessable();

        // A shorter first page, with a kind chosen.
        $this->getJson('/api/v1/en/reviews?category=videogames,card-games&first=1&per_page=2')
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonCount(1, 'data');
    }

    public function test_the_list_can_be_filtered_by_several_categories(): void
    {
        $this->published('a-game', now()->subDays(3));
        $this->published('a-card-game', now()->subDays(2), ReviewCategory::CardGames);
        $this->published('an-rpg', now()->subDay(), ReviewCategory::TabletopRpg);

        $this->getJson('/api/v1/en/reviews?category=videogames,tabletop-rpg')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.slug', 'an-rpg')
            ->assertJsonPath('data.1.slug', 'a-game');
        // The counts behind the filters stay those of every category.
        $this->getJson('/api/v1/en/reviews?category=videogames,videogames')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('meta.categories.1.published', 1);
        $this->getJson('/api/v1/en/reviews?category=videogames,movies')->assertUnprocessable();
        $this->getJson('/api/v1/en/reviews?category=videogames,')->assertUnprocessable();
    }

    public function test_a_review_shows_its_fact_sheet_and_translations(): void
    {
        $review = Review::factory()->create([
            'category' => ReviewCategory::TabletopRpg,
            'game' => 'Tormenta20',
            'platform' => 'Ignored',
            'release' => '2020-05-01',
            'publisher' => 'Jambô',
        ]);
        $en = ReviewTranslation::factory()->published()->for($review)->create([
            'slug' => 'the-review',
            'product' => 'Core rulebook',
            'genre' => 'Ignored',
            'format' => 'Ignored',
            'body' => "## Verdict\n\nGood.",
        ]);
        ReviewTranslation::factory()->published()->for($review)->create(['locale' => Locale::Es, 'slug' => 'la-resena']);
        ReviewTranslation::factory()->for($review)->create(['locale' => Locale::PtBr, 'slug' => 'rascunho']);

        $this->getJson('/api/v1/en/reviews/the-review')
            ->assertOk()
            ->assertJsonPath('data.title', $en->title)
            ->assertJsonPath('data.category', 'tabletop-rpg')
            // Entries a tabletop RPG does not have are dropped on save.
            ->assertJsonPath('data.facts', [
                'game' => 'Tormenta20',
                'platform' => null,
                'genre' => null,
                'release' => '2020-05-01',
                'developer' => null,
                'publisher' => 'Jambô',
                'product' => 'Core rulebook',
                'format' => null,
            ])
            ->assertJsonPath('data.body_html', "<h2>Verdict</h2>\n<p>Good.</p>\n")
            ->assertJsonPath('data.translations', ['en' => 'the-review', 'es' => 'la-resena'])
            ->assertJsonPath('data.seo.description', $en->summary);
    }

    public function test_drafts_scheduled_and_other_languages_are_not_found(): void
    {
        ReviewTranslation::factory()->create(['slug' => 'draft']);
        $this->published('scheduled', now()->addMinute());
        ReviewTranslation::factory()->published()->create(['slug' => 'spanish', 'locale' => Locale::Es]);

        foreach (['draft', 'scheduled', 'spanish', 'Bad_Slug'] as $slug) {
            $this->getJson("/api/v1/en/reviews/{$slug}")->assertNotFound();
        }
    }

    public function test_upcoming_is_the_next_scheduled_review_of_any_kind_with_its_date_and_without_slug_verdict_or_text(): void
    {
        $this->published('later', now()->addDays(2));
        $this->published('soon', now()->addHour(), ReviewCategory::TabletopRpg, ['game' => 'Next RPG']);
        $this->published('out', now()->subDay());

        $response = $this->getJson('/api/v1/en/upcoming/reviews')
            ->assertOk()
            ->assertJsonPath('data.category', 'tabletop-rpg')
            ->assertJsonPath('data.facts.game', 'Next RPG')
            ->assertJsonPath('data.published_at', now()->addHour()->toIso8601String());
        foreach (['slug', 'verdict', 'body'] as $hidden) {
            $this->assertArrayNotHasKey($hidden, $response->json('data'));
        }
        $this->getJson('/api/v1/es/upcoming/reviews')->assertOk()->assertJsonPath('data', null);
    }

    public function test_reviews_do_not_exist_while_the_feature_is_off(): void
    {
        $this->published('a-review', now()->subDay());
        config(['features.reviews' => false]);

        $this->getJson('/api/v1/en/reviews')->assertNotFound();
        $this->getJson('/api/v1/en/reviews/a-review')->assertNotFound();
        $this->getJson('/api/v1/en/upcoming/reviews')->assertNotFound();
    }

    public function test_reviews_are_counted_apart_and_a_new_kind_drops_the_old_entries(): void
    {
        WalkthroughTranslation::factory()->published()->create();
        $translation = $this->published('first', now()->subDay());
        $translation->update(['genre' => 'RPG']);
        $review = $translation->review;
        $this->assertSame(1, $review->fresh()?->number);

        $review->update(['category' => ReviewCategory::CardGames]);

        $this->assertNull($review->refresh()->platform);
        $this->assertNull($translation->fresh()?->genre);
    }

    public function test_the_release_is_a_year_or_a_real_date(): void
    {
        foreach (['1998' => true, '1994-03-12' => true, '2024-02-30' => false, '03/2024' => false, '2024-03' => false, '' => false] as $value => $valid) {
            $this->assertSame($valid, Review::isRelease((string) $value), (string) $value);
        }
    }

    public function test_the_list_can_be_searched_in_the_verdict_too_with_a_kind(): void
    {
        $this->published('fallout', now()->subDays(2))->update(['title' => 'Fallout 3', 'verdict' => 'The wasteland is the star.']);
        $this->published('sorcery', now()->subDay(), ReviewCategory::CardGames)->update(['title' => 'Sorcery', 'verdict' => 'A wasteland of cards.']);

        $this->getJson('/api/v1/en/reviews?q=wasteland')->assertOk()->assertJsonPath('data.*.slug', ['sorcery', 'fallout']);
        $this->getJson('/api/v1/en/reviews?q=wasteland&category=videogames')->assertOk()->assertJsonPath('data.*.slug', ['fallout']);
        $this->getJson('/api/v1/en/reviews?q=x')->assertUnprocessable()->assertJsonValidationErrors('q');
    }

    /**
     * @param  array<string, mixed>  $facts
     */
    private function published(string $slug, mixed $at, ReviewCategory $category = ReviewCategory::Videogames, array $facts = []): ReviewTranslation
    {
        return ReviewTranslation::factory()
            ->for(Review::factory()->create(['category' => $category, ...$facts]))
            ->create(['slug' => $slug, 'status' => PublicationStatus::Published, 'published_at' => $at]);
    }
}
