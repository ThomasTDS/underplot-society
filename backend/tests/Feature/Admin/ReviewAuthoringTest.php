<?php

namespace Tests\Feature\Admin;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Filament\Resources\Reviews\Pages\CreateReview;
use App\Filament\Resources\Reviews\Pages\ListReviews;
use App\Filament\Resources\Reviews\ReviewResource;
use App\Models\Review;
use App\Models\User;
use Closure;
use Filament\Actions\Testing\TestAction;
use Filament\Forms\Components\Repeater;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * Reviews are written in the panel like walkthroughs: three languages, a draft first,
 * then published or scheduled together.
 */
class ReviewAuthoringTest extends TestCase
{
    use RefreshDatabase;

    private Closure $undoRepeaterFake;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
        config(['features.reviews' => true]);
        $this->undoRepeaterFake = Repeater::fake();
        $this->actingAs(User::factory()->withTwoFactor()->create());
    }

    protected function tearDown(): void
    {
        ($this->undoRepeaterFake)();
        parent::tearDown();
    }

    public function test_a_review_is_created_published_and_unpublished(): void
    {
        Livewire::test(CreateReview::class)
            ->fillForm($this->formData())
            ->call('create')
            ->assertHasNoFormErrors();

        $review = Review::sole();
        $this->assertSame(ReviewCategory::CardGames, $review->category);
        $this->assertSame('Magic: The Gathering', $review->game);
        $this->assertSame('Starter deck', $review->translations()->where('locale', Locale::En)->value('product'));
        $this->assertSame(3, $review->translations()->where('status', PublicationStatus::Draft)->count());
        $this->getJson('/api/v1/en/reviews')->assertJsonPath('meta.total', 0);

        Livewire::test(ListReviews::class)
            ->callAction(TestAction::make('publish')->table($review))
            ->assertNotified('Published');

        $this->getJson('/api/v1/pt-br/reviews/a-analise')
            ->assertOk()
            ->assertJsonPath('data.number', 1)
            ->assertJsonPath('data.facts.release', '1993-08-05')
            ->assertJsonPath('data.facts.format', 'Dois jogadores');

        Livewire::test(ListReviews::class)
            ->callAction(TestAction::make('unpublish')->table($review))
            ->assertNotified('Unpublished');

        $this->getJson('/api/v1/pt-br/reviews/a-analise')->assertNotFound();
    }

    public function test_a_review_needs_a_kind_a_game_a_verdict_and_a_valid_release(): void
    {
        $data = $this->formData();
        $data['category'] = null;

        Livewire::test(CreateReview::class)
            ->fillForm($data)
            ->call('create')
            ->assertHasFormErrors(['category' => 'required']);

        $data = $this->formData();
        $data['game'] = '';
        $data['release'] = '03/2024';
        $data['translations'][0]['verdict'] = '';

        Livewire::test(CreateReview::class)
            ->fillForm($data)
            ->call('create')
            ->assertHasFormErrors(['game' => 'required', 'release', 'translations.0.verdict' => 'required']);

        $this->assertSame(0, Review::count());
    }

    public function test_the_panel_hides_reviews_while_the_feature_is_off(): void
    {
        config(['features.reviews' => false]);

        $this->assertFalse(ReviewResource::canAccess());
    }

    /**
     * @return array<string, mixed>
     */
    private function formData(): array
    {
        $translation = fn (Locale $locale, string $title, string $slug) => [
            'locale' => $locale->value,
            'title' => $title,
            'slug' => $slug,
            'summary' => "Summary: $title",
            'verdict' => "Verdict: $title",
            'product' => $locale === Locale::En ? 'Starter deck' : 'Deck de estreia',
            'format' => $locale === Locale::En ? 'Two players' : 'Dois jogadores',
            'body' => "## Veredito\n\nTexto.",
            'status' => PublicationStatus::Draft->value,
        ];

        return [
            'category' => ReviewCategory::CardGames->value,
            'game' => 'Magic: The Gathering',
            'release' => '1993-08-05',
            'translations' => [
                $translation(Locale::En, 'The review', 'the-review'),
                $translation(Locale::PtBr, 'A análise', 'a-analise'),
                $translation(Locale::Es, 'La reseña', 'la-resena'),
            ],
        ];
    }
}
