<?php

namespace Tests\Feature\Admin;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Filament\Resources\Walkthroughs\Pages\CreateWalkthrough;
use App\Filament\Resources\Walkthroughs\Pages\ListWalkthroughs;
use App\Models\User;
use App\Models\Walkthrough;
use Closure;
use Filament\Actions\Testing\TestAction;
use Filament\Forms\Components\Repeater;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * Walkthroughs are written in the panel like articles: three languages, a draft
 * first, then published or scheduled together.
 */
class WalkthroughAuthoringTest extends TestCase
{
    use RefreshDatabase;

    private Closure $undoRepeaterFake;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
        $this->undoRepeaterFake = Repeater::fake();
        $this->actingAs(User::factory()->withTwoFactor()->create());
    }

    protected function tearDown(): void
    {
        ($this->undoRepeaterFake)();
        parent::tearDown();
    }

    public function test_a_walkthrough_is_created_published_and_unpublished(): void
    {
        Livewire::test(CreateWalkthrough::class)
            ->fillForm($this->formData())
            ->call('create')
            ->assertHasNoFormErrors();

        $walkthrough = Walkthrough::sole();
        $this->assertSame('PlayStation', $walkthrough->platform);
        $this->assertSame(1997, $walkthrough->release_year);
        $this->assertNull($walkthrough->publisher);
        $this->assertSame(3, $walkthrough->translations()->where('status', PublicationStatus::Draft)->count());
        $this->getJson('/api/v1/en/walkthroughs')->assertJsonPath('meta.total', 0);

        Livewire::test(ListWalkthroughs::class)
            ->callAction(TestAction::make('publish')->table($walkthrough))
            ->assertNotified('Published');

        $this->getJson('/api/v1/pt-br/walkthroughs/o-guia')
            ->assertOk()
            ->assertJsonPath('data.number', 1)
            ->assertJsonPath('data.game.genres', ['RPG', 'Aventura'])
            ->assertJsonPath('data.toc.0.id', 'comeco');

        Livewire::test(ListWalkthroughs::class)
            ->callAction(TestAction::make('unpublish')->table($walkthrough))
            ->assertNotified('Unpublished');

        $this->getJson('/api/v1/pt-br/walkthroughs/o-guia')->assertNotFound();
    }

    public function test_more_than_two_genres_and_a_missing_platform_are_refused(): void
    {
        $data = $this->formData();
        $data['platform'] = '';
        $data['translations'][0]['genres'] = ['RPG', 'Action', 'Puzzle'];

        Livewire::test(CreateWalkthrough::class)
            ->fillForm($data)
            ->call('create')
            ->assertHasFormErrors(['platform' => 'required', 'translations.0.genres' => 'max']);

        $this->assertSame(0, Walkthrough::count());
    }

    /**
     * @return array<string, mixed>
     */
    private function formData(): array
    {
        $translation = fn (Locale $locale, string $title, string $slug, array $genres) => [
            'locale' => $locale->value,
            'title' => $title,
            'slug' => $slug,
            'summary' => "Synopsis: $title",
            'genres' => $genres,
            'body' => "## Começo\n\nTexto.\n\n### Vila\n\n## Fim",
            'status' => PublicationStatus::Draft->value,
        ];

        return [
            'platform' => 'PlayStation',
            'developer' => 'Square',
            'release_year' => 1997,
            'translations' => [
                $translation(Locale::En, 'The Guide', 'the-guide', ['RPG']),
                $translation(Locale::PtBr, 'O guia', 'o-guia', ['RPG', 'Aventura']),
                $translation(Locale::Es, 'La guía', 'la-guia', ['RPG']),
            ],
        ];
    }
}
