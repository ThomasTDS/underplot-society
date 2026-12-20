<?php

namespace Tests\Feature\Database;

use App\Models\Article;
use App\Models\ArticleTranslation;
use Database\Seeders\PartialTranslationSeeder;
use Database\Seeders\SampleContentSeeder;
use Database\Seeders\XssProbeSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SampleContentSeederTest extends TestCase
{
    use RefreshDatabase;

    public function test_samples_are_published_in_every_language_and_running_again_adds_nothing(): void
    {
        $this->seed(SampleContentSeeder::class);
        $this->seed(SampleContentSeeder::class);

        $this->assertSame(9, ArticleTranslation::count());
        foreach (['en', 'pt-br', 'es'] as $locale) {
            $this->getJson("/api/v1/{$locale}/articles")->assertOk()->assertJsonPath('meta.total', 3);
            $this->getJson("/api/v1/{$locale}/areas")->assertOk()->assertJsonCount(2, 'data');
        }
        $this->assertSame([1, 2, 3], Article::orderBy('number')->pluck('number')->all());
        $this->getJson('/api/v1/en/articles/sample-reading-the-fine-print')
            ->assertJsonPath('data.facts.0', ['label' => 'Topic', 'value' => 'Terms of service']);

        foreach (['en' => 'sample-a-first-walkthrough', 'pt-br' => 'exemplo-um-primeiro-guia', 'es' => 'ejemplo-una-primera-guia'] as $locale => $slug) {
            $this->getJson("/api/v1/{$locale}/walkthroughs")->assertJsonPath('meta.total', 1);
            $this->getJson("/api/v1/{$locale}/walkthroughs/{$slug}")
                ->assertOk()
                ->assertJsonPath('data.number', 1)
                ->assertJsonPath('data.game.publisher', null)
                ->assertJsonCount(2, 'data.toc')
                ->assertJsonCount(2, 'data.toc.0.children');
        }
    }

    public function test_reviews_of_two_kinds_are_published_in_every_language(): void
    {
        config(['features.reviews' => true]);
        $this->seed(SampleContentSeeder::class);
        $this->seed(SampleContentSeeder::class);

        foreach (['en', 'pt-br', 'es'] as $locale) {
            $this->getJson("/api/v1/{$locale}/reviews")
                ->assertJsonPath('meta.total', 2)
                ->assertJsonPath('meta.categories.2', ['category' => 'tabletop-rpg', 'published' => 0, 'scheduled' => false]);
        }
        $this->getJson('/api/v1/pt-br/reviews/exemplo-uma-review-de-cardgame')
            ->assertOk()
            ->assertJsonPath('data.facts.release', '2022')
            ->assertJsonPath('data.facts.product', 'Caixa de estreia')
            ->assertJsonPath('data.facts.genre', null);
    }

    public function test_the_xss_probe_is_published_and_reaches_the_api_harmless(): void
    {
        $this->seed([SampleContentSeeder::class, XssProbeSeeder::class, XssProbeSeeder::class]);

        $html = $this->getJson('/api/v1/es/articles/'.XssProbeSeeder::SLUG)->assertOk()->json('data.body_html');

        $this->assertStringContainsString('Text after the attacks.', $html);
        // The attacks may remain as visible, escaped text; none may remain as markup.
        $this->assertDoesNotMatchRegularExpression('/<(script|svg|iframe|details)\b/i', $html);
        $this->assertDoesNotMatchRegularExpression('/\s(href|src)="?\s*javascript/i', $html);
        $this->assertDoesNotMatchRegularExpression('/<[^>]+\son\w+=/i', $html);
    }

    public function test_the_partial_probe_is_visible_in_english_and_portuguese_only(): void
    {
        $this->seed([SampleContentSeeder::class, PartialTranslationSeeder::class, PartialTranslationSeeder::class]);

        $this->getJson('/api/v1/en/articles/partial-probe')
            ->assertOk()
            ->assertJsonPath('data.translations', ['en' => 'partial-probe', 'pt-br' => 'sonda-parcial']);
        $this->getJson('/api/v1/es/articles/sonda-parcial-es')->assertNotFound();
    }
}
