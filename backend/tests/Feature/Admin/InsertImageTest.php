<?php

namespace Tests\Feature\Admin;

use App\Enums\Locale;
use App\Filament\Resources\Articles\Pages\EditArticle;
use App\Filament\Resources\Reviews\Pages\EditReview;
use App\Filament\Support\InsertImage;
use App\Media\MediaLibrary;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Models\Media;
use App\Models\Review;
use App\Models\ReviewTranslation;
use App\Models\User;
use Closure;
use Filament\Actions\Testing\TestAction;
use Filament\Forms\Components\Repeater;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Component;
use Livewire\Features\SupportTesting\Testable;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * "Insert image" above a text editor: the image goes in, with the alternative text in
 * the language of the translation being edited, or is uploaded on the spot.
 */
class InsertImageTest extends TestCase
{
    use RefreshDatabase;

    private const ALT = ['en' => 'A raven [drawn]', 'pt-br' => 'Um corvo', 'es' => 'Un cuervo'];

    private Closure $undoRepeaterFake;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        Storage::fake('local');
        $this->undoRepeaterFake = Repeater::fake();
        $this->actingAs(User::factory()->withTwoFactor()->create());
    }

    protected function tearDown(): void
    {
        ($this->undoRepeaterFake)();
        parent::tearDown();
    }

    public function test_the_markdown_has_the_language_s_alternative_text_and_the_relative_address(): void
    {
        $media = $this->media();

        $this->assertSame("![Um corvo]({$media->relativeUrl()})", InsertImage::markdown($media, Locale::PtBr));
        // Brackets in the text would end it early.
        $this->assertSame("![A raven \\[drawn\\]]({$media->relativeUrl()})", InsertImage::markdown($media, Locale::En));
    }

    public function test_an_image_goes_into_the_article_s_text_at_the_cursor(): void
    {
        $media = $this->media();
        $article = Article::factory()->create();
        foreach (Locale::cases() as $locale) {
            ArticleTranslation::factory()->for($article)->create(['locale' => $locale]);
        }

        $page = Livewire::test(EditArticle::class, ['record' => $article->getRouteKey()]);
        $key = $this->itemKey($page, 'pt-br');

        $page->callAction(TestAction::make('insertImage')->schemaComponent("translations.$key.body"), data: ['media_id' => $media->id])
            ->assertHasNoActionErrors();

        $this->assertInserted($page, "translations.$key.body", "![Um corvo]({$media->relativeUrl()})");
    }

    public function test_the_review_s_editor_has_it_too(): void
    {
        config(['features.reviews' => true]);
        $media = $this->media();
        $review = Review::factory()->create();
        foreach (Locale::cases() as $locale) {
            ReviewTranslation::factory()->for($review)->create(['locale' => $locale]);
        }

        $page = Livewire::test(EditReview::class, ['record' => $review->getRouteKey()]);
        $key = $this->itemKey($page, 'es');

        $page->callAction(TestAction::make('insertImage')->schemaComponent("translations.$key.body"), data: ['media_id' => $media->id])
            ->assertHasNoActionErrors();

        $this->assertInserted($page, "translations.$key.body", "![Un cuervo]({$media->relativeUrl()})");
    }

    public function test_a_new_image_is_uploaded_from_the_window_with_its_alternative_texts(): void
    {
        $article = Article::factory()->create();
        foreach (Locale::cases() as $locale) {
            ArticleTranslation::factory()->for($article)->create(['locale' => $locale]);
        }

        $page = Livewire::test(EditArticle::class, ['record' => $article->getRouteKey()]);
        $key = $this->itemKey($page, 'en');

        $page->mountAction(TestAction::make('insertImage')->schemaComponent("translations.$key.body"))
            ->callAction(
                TestAction::make('createOption')->schemaComponent('media_id', schema: 'mountedActionSchema0'),
                data: ['file' => UploadedFile::fake()->image('new.png', 640, 480), 'alt' => self::ALT, 'credit' => 'Art: Someone'],
            )
            ->assertHasNoActionErrors();

        $media = Media::query()->sole();
        $this->assertSame('Art: Someone', $media->credit);
        $this->assertSame('Um corvo', $media->altText(Locale::PtBr));
        $page->assertSchemaStateSet(['media_id' => $media->id], 'mountedActionSchema0');
    }

    public function test_an_image_is_required(): void
    {
        $article = Article::factory()->create();
        foreach (Locale::cases() as $locale) {
            ArticleTranslation::factory()->for($article)->create(['locale' => $locale]);
        }

        $page = Livewire::test(EditArticle::class, ['record' => $article->getRouteKey()]);
        $key = $this->itemKey($page, 'en');

        $page->callAction(TestAction::make('insertImage')->schemaComponent("translations.$key.body"), data: ['media_id' => null])
            ->assertHasActionErrors(['media_id' => 'required']);
    }

    private function media(): Media
    {
        return app(MediaLibrary::class)->store(UploadedFile::fake()->image('raven.png', 800, 600), self::ALT);
    }

    /**
     * @param  Testable<Component>  $page
     */
    private function itemKey(Testable $page, string $locale): string|int
    {
        $state = $page->get('data.translations');
        $this->assertIsArray($state);
        $key = collect($state)->search(fn (array $item) => $item['locale'] === $locale);
        $this->assertNotFalse($key);

        return $key;
    }

    /**
     * @param  Testable<Component>  $page
     */
    private function assertInserted(Testable $page, string $component, string $markdown): void
    {
        $scripts = array_column($page->effects['xjs'] ?? [], 'expression');
        $this->assertCount(1, $scripts);
        $this->assertStringContainsString(json_encode($markdown, JSON_THROW_ON_ERROR | JSON_HEX_TAG), $scripts[0]);
        // Into the editor of that translation, by its element id.
        $this->assertStringContainsString('getElementById("form.'.$component.'")', $scripts[0]);
    }
}
