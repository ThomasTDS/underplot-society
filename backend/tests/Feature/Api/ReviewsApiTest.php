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

    public function test_the_list_has_only_visible_reviews_in_the_language_newest_first(): void
    {
        $this->published('older', now()->subDays(3));
        $this->published('newer', now()->subDay(), ReviewCategory::Cardgame, ['card_game' => 'Magic: The Gathering', 'platform' => null]);
        ReviewTranslation::factory()->create(['slug' => 'draft']);
        ReviewTranslation::factory()->create(['slug' => 'scheduled', 'status' => PublicationStatus::Published, 'published_at' => now()->addDay()]);
        ReviewTranslation::factory()->published()->create(['slug' => 'portugues', 'locale' => Locale::PtBr]);

        $this->getJson('/api/v1/en/reviews')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.slug', 'newer')
            ->assertJsonPath('data.0.category', 'cardgame')
            ->assertJsonPath('data.0.label', 'Magic: The Gathering')
            ->assertJsonPath('data.1.slug', 'older')
            ->assertJsonPath('data.1.category', 'games')
            ->assertJsonPath('data.1.label', 'PlayStation')
            ->assertJsonMissingPath('data.0.body');
    }

    public function test_the_list_is_filtered_by_category(): void
    {
        $this->published('a-game', now()->subDay());
        $this->published('a-card-game', now()->subDay(), ReviewCategory::Cardgame);
        $this->published('an-rpg', now()->subDay(), ReviewCategory::Rpg);

        $this->getJson('/api/v1/en/reviews?category=rpg')
            ->assertOk()
            ->assertJsonPath('meta.total', 1)
            ->assertJsonPath('data.0.slug', 'an-rpg');
        $this->getJson('/api/v1/en/reviews?category=movies')->assertUnprocessable();
        $this->getJson('/api/v1/en/reviews?per_page=51')->assertUnprocessable();
    }

    public function test_a_review_shows_its_details_and_translations(): void
    {
        $review = Review::factory()->create([
            'category' => ReviewCategory::Rpg,
            'rpg_system' => 'Tormenta20',
            'publisher' => 'Jambô',
            'release_year' => 2020,
        ]);
        $en = ReviewTranslation::factory()->published()->for($review)->create([
            'slug' => 'the-review',
            'genres' => ['Fantasy'],
            'body' => "## Verdict\n\nGood.",
        ]);
        ReviewTranslation::factory()->published()->for($review)->create(['locale' => Locale::Es, 'slug' => 'la-resena']);
        ReviewTranslation::factory()->for($review)->create(['locale' => Locale::PtBr, 'slug' => 'rascunho']);

        $this->getJson('/api/v1/en/reviews/the-review')
            ->assertOk()
            ->assertJsonPath('data.title', $en->title)
            ->assertJsonPath('data.category', 'rpg')
            ->assertJsonPath('data.label', 'Tormenta20')
            ->assertJsonPath('data.details', [
                'platform' => null,
                // Genres belong to game reviews only.
                'genres' => [],
                'developer' => null,
                'card_game' => null,
                'card_set' => null,
                'rpg_system' => 'Tormenta20',
                'publisher' => 'Jambô',
                'release_year' => 2020,
            ])
            ->assertJsonPath('data.body_html', "<h2>Verdict</h2>\n<p>Good.</p>\n")
            ->assertJsonPath('data.translations', ['en' => 'the-review', 'es' => 'la-resena'])
            ->assertJsonPath('data.seo.description', $en->summary);
    }

    public function test_drafts_scheduled_and_other_languages_are_not_found(): void
    {
        ReviewTranslation::factory()->create(['slug' => 'draft']);
        ReviewTranslation::factory()->create(['slug' => 'scheduled', 'status' => PublicationStatus::Published, 'published_at' => now()->addMinute()]);
        ReviewTranslation::factory()->published()->create(['slug' => 'spanish', 'locale' => Locale::Es]);

        foreach (['draft', 'scheduled', 'spanish', 'Bad_Slug'] as $slug) {
            $this->getJson("/api/v1/en/reviews/{$slug}")->assertNotFound();
        }
    }

    public function test_reviews_do_not_exist_while_the_feature_is_off(): void
    {
        $this->published('a-review', now()->subDay());
        config(['features.reviews' => false]);

        $this->getJson('/api/v1/en/reviews')->assertNotFound();
        $this->getJson('/api/v1/en/reviews/a-review')->assertNotFound();
    }

    public function test_reviews_are_counted_apart_and_keep_only_their_category_details(): void
    {
        WalkthroughTranslation::factory()->published()->create();
        $review = $this->published('first', now()->subDay())->review;
        $this->assertSame(1, $review->fresh()?->number);

        $review->update(['category' => ReviewCategory::Cardgame, 'card_game' => 'Magic: The Gathering', 'developer' => 'Someone']);

        $review->refresh();
        $this->assertNull($review->platform);
        $this->assertNull($review->developer);
        $this->assertSame('Magic: The Gathering', $review->card_game);
    }

    /**
     * @param  array<string, mixed>  $details
     */
    private function published(string $slug, mixed $at, ReviewCategory $category = ReviewCategory::Games, array $details = []): ReviewTranslation
    {
        return ReviewTranslation::factory()
            ->for(Review::factory()->create(['category' => $category, ...$details]))
            ->create(['slug' => $slug, 'status' => PublicationStatus::Published, 'published_at' => $at]);
    }
}
