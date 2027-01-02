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

        // A shorter first page: 1, then 2.
        $this->getJson('/api/v1/en/walkthroughs?first=1&per_page=2&page=2')
            ->assertJsonPath('meta.last_page', 2)
            ->assertJsonPath('data.*.slug', ['guide-2', 'guide-3']);
    }

    public function test_the_list_can_be_filtered_by_platforms_which_add_up_and_are_counted(): void
    {
        $on = fn (string $slug, string $platform, int $days, Locale $locale = Locale::En) => WalkthroughTranslation::factory()
            ->for(Walkthrough::factory()->create(['platform' => $platform]))
            ->create(['slug' => $slug, 'locale' => $locale, 'status' => PublicationStatus::Published, 'published_at' => now()->subDays($days)]);
        $on('snes-old', 'Super Nintendo', 4);
        $on('snes-new', 'Super Nintendo', 1);
        $on('ps2', 'PlayStation 2', 2);
        $on('n64', 'Nintendo 64', 3);
        $on('psp-pt', 'PlayStation Portable', 1, Locale::PtBr);
        WalkthroughTranslation::factory()
            ->for(Walkthrough::factory()->create(['platform' => 'Game Boy']))
            ->create(['slug' => 'gb-soon', 'status' => PublicationStatus::Published, 'published_at' => now()->addDay()]);

        $this->getJson('/api/v1/en/walkthroughs')
            ->assertOk()
            ->assertJsonPath('meta.platforms', [
                ['slug' => 'nintendo-64', 'name' => 'Nintendo 64', 'published' => 1],
                ['slug' => 'playstation-2', 'name' => 'PlayStation 2', 'published' => 1],
                ['slug' => 'super-nintendo', 'name' => 'Super Nintendo', 'published' => 2],
            ]);

        $this->getJson('/api/v1/en/walkthroughs?platform=super-nintendo,playstation-2,super-nintendo')
            ->assertOk()
            ->assertJsonPath('data.*.slug', ['snes-new', 'ps2', 'snes-old'])
            ->assertJsonPath('meta.total', 3)
            ->assertJsonPath('meta.published', 4)
            ->assertJsonCount(3, 'meta.platforms');

        // A platform with nothing out in this language is not one to filter by.
        $this->getJson('/api/v1/en/walkthroughs?platform=playstation-portable')->assertUnprocessable()->assertJsonValidationErrors('platform');
        $this->getJson('/api/v1/en/walkthroughs?platform=game-boy')->assertUnprocessable();
    }

    public function test_the_list_can_be_searched_with_a_platform(): void
    {
        $on = fn (string $slug, string $platform, string $title) => WalkthroughTranslation::factory()
            ->for(Walkthrough::factory()->create(['platform' => $platform]))
            ->create(['slug' => $slug, 'title' => $title, 'status' => PublicationStatus::Published, 'published_at' => now()->subDay()]);
        $on('chrono-snes', 'Super Nintendo', 'Chrono Trigger');
        $on('chrono-ds', 'Nintendo DS', 'Chrono Trigger DS');
        $on('mana', 'Super Nintendo', 'Secret of Mana');

        $this->getJson('/api/v1/en/walkthroughs?q=chrono')->assertOk()->assertJsonPath('meta.total', 2);
        $this->getJson('/api/v1/en/walkthroughs?q=chrono&platform=super-nintendo')->assertOk()->assertJsonPath('data.*.slug', ['chrono-snes']);
    }

    public function test_a_malformed_platform_is_a_422(): void
    {
        foreach (['platform=', 'platform=Super%20Nintendo', 'platform[]=snes', 'platform=snes,,ps2', 'platform='.str_repeat('a', 501)] as $query) {
            $this->getJson("/api/v1/en/walkthroughs?$query")->assertUnprocessable()->assertJsonValidationErrors('platform');
        }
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
