<?php

namespace Tests\Feature\Api;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WalkthroughsApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
    }

    public function test_the_list_has_only_visible_walkthroughs_in_the_language_newest_first(): void
    {
        $older = $this->published('older', now()->subDays(3));
        $newer = $this->published('newer', now()->subDay());
        WalkthroughTranslation::factory()->create(['slug' => 'draft']);
        WalkthroughTranslation::factory()->create(['slug' => 'scheduled', 'status' => PublicationStatus::Published, 'published_at' => now()->addDay()]);
        WalkthroughTranslation::factory()->published()->create(['slug' => 'portugues', 'locale' => Locale::PtBr]);

        $this->getJson('/api/v1/en/walkthroughs')
            ->assertOk()
            ->assertJsonPath('meta.total', 2)
            ->assertJsonPath('data.0.slug', 'newer')
            ->assertJsonPath('data.1.slug', 'older')
            ->assertJsonPath('data.0.number', $newer->walkthrough->number)
            ->assertJsonPath('data.1.number', $older->walkthrough->number)
            ->assertJsonPath('data.0.platform', 'PlayStation')
            ->assertJsonPath('data.0.genres', ['RPG'])
            ->assertJsonMissingPath('data.0.body');
    }

    public function test_the_list_is_paginated(): void
    {
        foreach (range(1, 3) as $n) {
            $this->published("guide-{$n}", now()->subDays($n));
        }

        $this->getJson('/api/v1/en/walkthroughs?per_page=2&page=2')
            ->assertOk()
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonCount(1, 'data');
        $this->getJson('/api/v1/en/walkthroughs?per_page=51')->assertUnprocessable();
    }

    public function test_a_walkthrough_shows_its_game_contents_and_translations(): void
    {
        $walkthrough = Walkthrough::factory()->create([
            'platform' => 'Super Nintendo',
            'developer' => 'Square',
            'publisher' => null,
            'release_year' => 1995,
            'franchise' => null,
            'alternative_names' => 'Kurono Torigā',
        ]);
        $en = WalkthroughTranslation::factory()->published()->for($walkthrough)->create([
            'slug' => 'the-guide',
            'genres' => ['RPG', ' Adventure ', ''],
            'body' => "## Start\n\n### Town\n\n## End",
        ]);
        WalkthroughTranslation::factory()->published()->for($walkthrough)->create(['locale' => Locale::Es, 'slug' => 'la-guia']);
        WalkthroughTranslation::factory()->for($walkthrough)->create(['locale' => Locale::PtBr, 'slug' => 'rascunho']);

        $this->getJson('/api/v1/en/walkthroughs/the-guide')
            ->assertOk()
            ->assertJsonPath('data.title', $en->title)
            ->assertJsonPath('data.game', [
                'platform' => 'Super Nintendo',
                'genres' => ['RPG', 'Adventure'],
                'developer' => 'Square',
                'publisher' => null,
                'release_year' => 1995,
                'franchise' => null,
                'alternative_names' => 'Kurono Torigā',
            ])
            ->assertJsonPath('data.toc', [
                ['id' => 'start', 'title' => 'Start', 'children' => [['id' => 'town', 'title' => 'Town']]],
                ['id' => 'end', 'title' => 'End', 'children' => []],
            ])
            ->assertJsonPath('data.body_html', "<h2 id=\"start\">Start</h2>\n<h3 id=\"town\">Town</h3>\n<h2 id=\"end\">End</h2>\n")
            ->assertJsonPath('data.translations', ['en' => 'the-guide', 'es' => 'la-guia'])
            ->assertJsonPath('data.seo.description', $en->summary);
    }

    public function test_drafts_scheduled_and_other_languages_are_not_found(): void
    {
        WalkthroughTranslation::factory()->create(['slug' => 'draft']);
        WalkthroughTranslation::factory()->create(['slug' => 'scheduled', 'status' => PublicationStatus::Published, 'published_at' => now()->addMinute()]);
        WalkthroughTranslation::factory()->published()->create(['slug' => 'spanish', 'locale' => Locale::Es]);

        foreach (['draft', 'scheduled', 'spanish', 'Bad_Slug'] as $slug) {
            $this->getJson("/api/v1/en/walkthroughs/{$slug}")->assertNotFound();
        }
        $this->getJson('/api/v1/fr/walkthroughs')->assertNotFound();
    }

    public function test_upcoming_shows_the_next_scheduled_walkthroughs_without_slug_or_text(): void
    {
        $soon = now()->addHours(2);
        foreach (['Zelda guide', 'alpha guide'] as $title) {
            WalkthroughTranslation::factory()->create(['title' => $title, 'status' => PublicationStatus::Published, 'published_at' => $soon]);
        }
        WalkthroughTranslation::factory()->create(['title' => 'Later', 'status' => PublicationStatus::Published, 'published_at' => now()->addDay()]);
        WalkthroughTranslation::factory()->create(['title' => 'Draft', 'published_at' => now()->addHour()]);
        $this->published('out', now()->subDay());

        $response = $this->getJson('/api/v1/en/upcoming/walkthroughs')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.title', 'alpha guide')
            ->assertJsonPath('data.1.title', 'Zelda guide')
            ->assertJsonPath('data.0.platform', 'PlayStation')
            ->assertJsonPath('data.0.published_at', $soon->toIso8601String());

        $this->assertArrayNotHasKey('slug', $response->json('data.0'));
        $this->assertArrayNotHasKey('body', $response->json('data.0'));
        $this->getJson('/api/v1/es/upcoming/walkthroughs')->assertOk()->assertJsonCount(0, 'data');
    }

    public function test_walkthroughs_are_counted_apart_from_articles(): void
    {
        $article = Article::factory()->create();
        ArticleTranslation::factory()->published()->for($article)->create();
        $this->assertSame(1, $article->fresh()?->number);

        $guide = $this->published('first-guide', now()->subDay());

        $this->assertSame(1, $guide->walkthrough->fresh()?->number);
        $this->getJson('/api/v1/en/articles')->assertJsonPath('meta.total', 1);
    }

    private function published(string $slug, mixed $at): WalkthroughTranslation
    {
        return WalkthroughTranslation::factory()->create([
            'slug' => $slug,
            'status' => PublicationStatus::Published,
            'published_at' => $at,
        ]);
    }
}
