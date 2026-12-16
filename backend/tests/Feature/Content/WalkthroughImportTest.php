<?php

namespace Tests\Feature\Content;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Testing\PendingCommand;
use Tests\TestCase;

/**
 * walkthrough:import creates a draft from a JSON file for review in the panel; it
 * never publishes and never touches a walkthrough that exists.
 */
class WalkthroughImportTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<string> */
    private array $files = [];

    protected function tearDown(): void
    {
        foreach ($this->files as $file) {
            @unlink($file);
        }

        parent::tearDown();
    }

    /**
     * @return array<string, mixed>
     */
    private function guide(): array
    {
        return [
            'game' => [
                'platform' => 'PlayStation',
                'developer' => 'Sample Studio',
                'release_year' => 1998,
                'franchise' => 'Sample Saga',
            ],
            'translations' => [
                'pt-br' => [
                    'title' => 'Um Jogo de Exemplo',
                    'summary' => 'Uma sinopse.',
                    'genres' => ['RPG', 'Aventura'],
                    'body' => "## Começo\n\nTexto.\n\n### A cidade\n\nMais texto.",
                ],
            ],
        ];
    }

    /**
     * @param  array<mixed>|string  $content
     */
    private function file(array|string $content): string
    {
        $file = tempnam(sys_get_temp_dir(), 'guide');
        file_put_contents($file, is_string($content) ? $content : json_encode($content));
        $this->files[] = $file;

        return $file;
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function import(array $arguments): PendingCommand
    {
        $command = $this->artisan('walkthrough:import', $arguments);

        if (! $command instanceof PendingCommand) {
            $this->fail('Expected a pending command.');
        }

        return $command;
    }

    public function test_creates_a_draft_with_the_game_and_the_text_as_given(): void
    {
        $this->import(['file' => $this->file($this->guide())])
            ->expectsOutputToContain('created as a draft')
            ->expectsOutputToContain('Missing before it can be published: en, es.')
            ->assertSuccessful();

        $walkthrough = Walkthrough::sole();
        $this->assertSame('PlayStation', $walkthrough->platform);
        $this->assertSame('Sample Studio', $walkthrough->developer);
        $this->assertSame(1998, $walkthrough->release_year);
        $this->assertSame('Sample Saga', $walkthrough->franchise);
        $this->assertNull($walkthrough->publisher);
        $this->assertNull($walkthrough->number);

        $translation = $walkthrough->translations()->sole();
        $this->assertSame(Locale::PtBr, $translation->locale);
        $this->assertSame('um-jogo-de-exemplo', $translation->slug);
        $this->assertSame(PublicationStatus::Draft, $translation->status);
        $this->assertNull($translation->published_at);
        $this->assertSame(['RPG', 'Aventura'], $translation->genres);
        $this->assertSame($this->guide()['translations']['pt-br']['body'], $translation->body);
    }

    public function test_imports_every_language_in_the_file_and_keeps_a_given_slug(): void
    {
        $guide = $this->guide();
        $guide['translations']['en'] = ['title' => 'A Sample Game', 'slug' => 'sample-game', 'summary' => 'A synopsis.', 'genres' => ['RPG'], 'body' => 'Text.'];
        $guide['translations']['es'] = ['title' => 'Un Juego', 'summary' => 'Una sinopsis.', 'genres' => ['RPG'], 'body' => 'Texto.', 'seo_title' => 'Juego'];

        $this->import(['file' => $this->file($guide)])
            ->doesntExpectOutputToContain('Missing before')
            ->assertSuccessful();

        $this->assertSame(3, WalkthroughTranslation::count());
        $this->assertSame('sample-game', WalkthroughTranslation::where('locale', 'en')->value('slug'));
        $this->assertSame('Juego', WalkthroughTranslation::where('locale', 'es')->value('seo_title'));
        $this->assertSame(0, WalkthroughTranslation::query()->visible()->count());
    }

    public function test_check_saves_nothing(): void
    {
        $this->import(['file' => $this->file($this->guide()), '--check' => true])
            ->expectsOutputToContain('Nothing was saved')
            ->assertSuccessful();

        $this->assertSame(0, Walkthrough::count());
    }

    public function test_never_touches_a_walkthrough_whose_slug_is_taken(): void
    {
        $existing = Walkthrough::factory()->create(['platform' => 'SNES']);
        WalkthroughTranslation::factory()->for($existing)->create([
            'locale' => Locale::PtBr, 'slug' => 'um-jogo-de-exemplo', 'title' => 'Outro',
        ]);

        $this->import(['file' => $this->file($this->guide())])
            ->expectsOutputToContain('has already been taken')
            ->assertFailed();

        $this->assertSame(1, Walkthrough::count());
        $this->assertSame('Outro', WalkthroughTranslation::sole()->title);
    }

    public function test_refuses_an_invalid_file_and_saves_nothing(): void
    {
        $tooMany = $this->guide();
        $tooMany['translations']['pt-br']['genres'] = ['RPG', 'Ação', 'Terror'];
        unset($tooMany['game']['platform']);

        $this->import(['file' => $this->file($tooMany)])
            ->expectsOutputToContain('platform')
            ->expectsOutputToContain('genres')
            ->assertFailed();

        $unknown = $this->guide();
        $unknown['translations']['fr'] = $unknown['translations']['pt-br'];
        $this->import(['file' => $this->file($unknown)])->assertFailed();

        $this->import(['file' => $this->file('{not json')])
            ->expectsOutputToContain('not valid JSON')
            ->assertFailed();

        $this->import(['file' => 'missing-file.json'])
            ->expectsOutputToContain('Cannot read')
            ->assertFailed();

        $this->assertSame(0, Walkthrough::count());
    }

    public function test_reads_a_file_saved_with_a_byte_order_mark(): void
    {
        $this->import(['file' => $this->file("\xEF\xBB\xBF".json_encode($this->guide()))])
            ->assertSuccessful();

        $this->assertSame(1, Walkthrough::count());
    }
}
