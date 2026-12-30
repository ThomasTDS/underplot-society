<?php

namespace Tests\Feature\Media;

use App\Enums\Locale;
use App\Media\InvalidMedia;
use App\Media\MediaLibrary;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Models\Media;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Testing\PendingCommand;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MediaLibraryTest extends TestCase
{
    use RefreshDatabase;

    private const ALT = ['en' => 'A raven on a skull', 'pt-br' => 'Um corvo sobre um crânio', 'es' => 'Un cuervo sobre un cráneo'];

    private MediaLibrary $library;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');
        $this->library = new MediaLibrary;
    }

    // Accepted images.

    /**
     * @return iterable<string, array{'jpeg'|'png'|'webp'}>
     */
    public static function acceptedFormats(): iterable
    {
        yield 'JPEG' => ['jpeg'];
        yield 'PNG' => ['png'];
        yield 'WebP' => ['webp'];
    }

    /**
     * @param  'jpeg'|'png'|'webp'  $format
     */
    #[DataProvider('acceptedFormats')]
    public function test_an_image_is_stored_as_webp_under_a_random_name(string $format): void
    {
        $media = $this->library->store($this->upload($this->image($format, 800, 600), "My Holiday Photo.$format"), self::ALT);

        $this->assertMatchesRegularExpression('#^media/[0-9a-f-]{36}\.webp$#', $media->path);
        $this->assertSame('image/webp', $media->mime_type);
        $this->assertSame([800, 600], [$media->width, $media->height]);

        $stored = (string) Storage::disk('public')->get($media->path);
        $this->assertSame(strlen($stored), $media->size_bytes);
        $this->assertSame('image/webp', (new \finfo(FILEINFO_MIME_TYPE))->buffer($stored));
    }

    public function test_alternative_text_is_saved_in_every_language(): void
    {
        $media = $this->library->store($this->upload($this->image('png')), self::ALT);

        $this->assertEquals(
            self::ALT,
            $media->translations()->get()->mapWithKeys(fn ($t) => [$t->locale->value => $t->alt_text])->all(),
        );
    }

    public function test_a_wide_image_is_scaled_down_to_2400_pixels(): void
    {
        $media = $this->library->store($this->upload($this->image('jpeg', 3000, 600)), self::ALT);

        $this->assertSame([2400, 480], [$media->width, $media->height]);
    }

    public function test_smaller_copies_are_made_for_cards_and_phones(): void
    {
        $media = $this->library->store($this->upload($this->image('jpeg', 1600, 1000)), self::ALT);

        $this->assertSame([480, 1024], array_column($media->variants ?? [], 'width'));
        $this->assertSame([300, 640], array_column($media->variants ?? [], 'height'));
        foreach ($media->variants ?? [] as $variant) {
            $this->assertStringStartsWith(substr($media->path, 0, -5).'-', $variant['path']);
            $this->assertSame('image/webp', (new \finfo(FILEINFO_MIME_TYPE))->buffer((string) Storage::disk('public')->get($variant['path'])));
        }
    }

    public function test_only_copies_narrower_than_the_image_are_made(): void
    {
        $small = $this->library->store($this->upload($this->image('png', 400, 300)), self::ALT);
        $medium = $this->library->store($this->upload($this->image('png', 800, 600)), self::ALT);

        $this->assertSame([], $small->variantUrls());
        $this->assertSame([480], array_column($medium->variants ?? [], 'width'));
    }

    public function test_the_command_makes_the_copies_an_older_image_lacks_and_is_safe_to_repeat(): void
    {
        $media = $this->library->store($this->upload($this->image('jpeg', 1600, 1000)), self::ALT);
        Storage::disk('public')->delete(array_column($media->variants ?? [], 'path'));
        $media->update(['variants' => null]);

        $this->makeVariants()->expectsOutputToContain('2 smaller copies made.')->assertSuccessful();
        $this->makeVariants()->expectsOutputToContain('0 smaller copies made.')->assertSuccessful();

        $variants = $media->refresh()->variants ?? [];
        $this->assertSame([480, 1024], array_column($variants, 'width'));
        Storage::disk('public')->assertExists(array_column($variants, 'path'));
    }

    public function test_an_unreadable_image_is_reported_and_skipped_without_failing_the_command(): void
    {
        Storage::disk('public')->put('media/broken.webp', 'not an image');
        $broken = Media::factory()->create(['disk' => 'public', 'path' => 'media/broken.webp', 'width' => 1600, 'height' => 1000]);

        $this->makeVariants()->expectsOutputToContain("#{$broken->id}")->assertSuccessful();

        $this->assertNull($broken->refresh()->variants);
    }

    public function test_metadata_and_anything_appended_to_the_file_are_dropped(): void
    {
        $jpeg = $this->image('jpeg', 200, 100);
        // An APP1 segment right after the start-of-image marker, where cameras put EXIF
        // data such as the GPS position, plus a script appended after the image.
        $exif = "Exif\0\0GPS-LATITUDE-23.55-LONGITUDE-46.63";
        $withMetadata = substr($jpeg, 0, 2)."\xFF\xE1".pack('n', strlen($exif) + 2).$exif.substr($jpeg, 2);
        $polyglot = $withMetadata.'<?php system($_GET["c"]); ?>';

        $media = $this->library->store($this->upload($polyglot, 'photo.jpg'), self::ALT);

        $stored = (string) Storage::disk('public')->get($media->path);
        $this->assertStringNotContainsString('GPS-LATITUDE', $stored);
        $this->assertStringNotContainsString('<?php', $stored);
    }

    // Refused files.

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function disguisedFiles(): iterable
    {
        yield 'PHP script named .jpg' => ['<?php system($_GET["c"]); ?>', 'shell.jpg'];
        yield 'PHP script named .png.php' => ['<?php echo 1;', 'image.png.php'];
        yield 'HTML named .png' => ['<html><script>alert(1)</script></html>', 'page.png'];
        yield 'SVG with a script' => ['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', 'logo.svg'];
        yield 'SVG named .webp' => ['<svg xmlns="http://www.w3.org/2000/svg"/>', 'logo.webp'];
        yield 'PDF named .jpg' => ["%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF", 'doc.jpg'];
        yield 'empty file' => ['', 'empty.jpg'];
        yield 'JPEG header only' => ["\xFF\xD8\xFF\xE0\x00\x10JFIF\x00", 'truncated.jpg'];
    }

    #[DataProvider('disguisedFiles')]
    public function test_a_file_that_is_not_an_accepted_image_is_refused(string $content, string $name): void
    {
        $this->assertRefused(fn () => $this->library->store($this->upload($content, $name), self::ALT));
    }

    public function test_a_gif_is_refused(): void
    {
        $this->assertRefused(fn () => $this->library->store($this->upload($this->image('gif'), 'anim.gif'), self::ALT), 'Only JPEG, PNG and WebP');
    }

    public function test_a_file_over_5_mb_is_refused(): void
    {
        $big = $this->image('png').str_repeat("\0", MediaLibrary::MAX_BYTES);

        $this->assertRefused(fn () => $this->library->store($this->upload($big), self::ALT), 'at most 5 MB');
    }

    public function test_an_image_over_16_megapixels_is_refused_before_decoding(): void
    {
        // A PNG header claiming 10000 × 10000 pixels; decoding it would take ~400 MB.
        $ihdr = pack('N2', 10000, 10000)."\x08\x06\x00\x00\x00";
        $png = "\x89PNG\r\n\x1a\n".pack('N', 13).'IHDR'.$ihdr.pack('N', crc32('IHDR'.$ihdr));

        $this->assertRefused(fn () => $this->library->store($this->upload($png, 'huge.png'), self::ALT), '16 megapixels');
    }

    /**
     * @return iterable<string, array{array<string, string>, string}>
     */
    public static function badAltTexts(): iterable
    {
        yield 'missing in Spanish' => [['en' => 'x', 'pt-br' => 'x'], 'Español is missing'];
        yield 'blank in Portuguese' => [['en' => 'x', 'pt-br' => '   ', 'es' => 'x'], 'Português (Brasil) is missing'];
        yield 'none at all' => [[], 'English is missing'];
        yield 'too long' => [['en' => str_repeat('a', 301), 'pt-br' => 'x', 'es' => 'x'], 'longer than 300'];
    }

    /**
     * @param  array<string, string>  $alt
     */
    #[DataProvider('badAltTexts')]
    public function test_an_image_without_alternative_text_in_every_language_is_refused(array $alt, string $message): void
    {
        $this->assertRefused(fn () => $this->library->store($this->upload($this->image('png')), $alt), $message);
    }

    // Changing and deleting.

    public function test_alternative_texts_are_updated_and_still_required(): void
    {
        $media = $this->library->store($this->upload($this->image('png')), self::ALT);

        $this->library->updateAltTexts($media, ['en' => 'New', 'pt-br' => 'Novo', 'es' => 'Nuevo']);
        $this->assertSame('Novo', $media->translations()->where('locale', 'pt-br')->value('alt_text'));

        $this->expectException(InvalidMedia::class);
        $this->library->updateAltTexts($media, ['en' => 'New', 'pt-br' => '', 'es' => 'Nuevo']);
    }

    public function test_deleting_an_image_deletes_the_file_and_clears_covers(): void
    {
        $media = $this->library->store($this->upload($this->image('png', 1200, 800)), self::ALT);
        $article = Article::factory()->for($media, 'cover')->create();

        $media->delete();

        Storage::disk('public')->assertMissing($media->path);
        $this->assertSame([], Storage::disk('public')->allFiles());
        $this->assertNull($article->refresh()->cover_media_id);
    }

    // Replacing the file.

    public function test_another_file_takes_the_image_s_place_and_the_old_files_go(): void
    {
        $media = $this->library->store($this->upload($this->image('png', 1200, 800)), self::ALT);
        $article = Article::factory()->for($media, 'cover')->create();
        $old = [$media->path, ...array_column($media->variants ?? [], 'path')];
        $id = $media->id;

        $this->library->replace($media, $this->upload($this->image('jpeg', 600, 400), 'right.jpg'));

        $this->assertSame($id, $media->id);
        $this->assertNotContains($media->path, $old);
        $this->assertSame([600, 400], [$media->width, $media->height]);
        $this->assertSame([480], array_column($media->variants ?? [], 'width'));
        $this->assertSame(self::ALT['pt-br'], $media->altText(Locale::PtBr));
        $this->assertSame($id, $article->refresh()->cover_media_id);
        foreach ($old as $path) {
            Storage::disk('public')->assertMissing($path);
        }
        $this->assertEqualsCanonicalizing([$media->path, ...array_column($media->variants ?? [], 'path')], Storage::disk('public')->allFiles());
    }

    public function test_every_text_showing_the_image_moves_to_the_new_file(): void
    {
        $media = $this->library->store($this->upload($this->image('png', 1200, 800)), self::ALT);
        $other = $this->library->store($this->upload($this->image('png', 300, 200)), self::ALT);
        $copy = $media->variants[0]['path'] ?? $this->fail('No smaller copy.');
        $article = ArticleTranslation::factory()->create([
            'body' => "Before.\n\n![A raven]({$media->relativeUrl()})\n\n![Same, full address]({$media->url()})\n\n![Other]({$other->relativeUrl()})\n",
        ]);
        $walkthrough = WalkthroughTranslation::factory()->for(Walkthrough::factory())->create(['body' => "![Small](/storage/{$copy})\n"]);
        $untouched = ArticleTranslation::factory()->create(['body' => "![Other]({$other->relativeUrl()})\n"]);
        $before = $untouched->updated_at;

        $this->travel(1)->minute();
        $this->library->replace($media, $this->upload($this->image('png', 900, 600)));

        $this->assertSame(
            "Before.\n\n![A raven]({$media->relativeUrl()})\n\n![Same, full address]({$media->url()})\n\n![Other]({$other->relativeUrl()})\n",
            $article->refresh()->body,
        );
        $this->assertSame("![Small]({$media->relativeUrl()})\n", $walkthrough->refresh()->body);
        $this->assertEquals($before, $untouched->refresh()->updated_at);
    }

    public function test_a_refused_file_leaves_the_image_as_it_was(): void
    {
        $media = $this->library->store($this->upload($this->image('png', 1200, 800)), self::ALT);
        $files = Storage::disk('public')->allFiles();
        $path = $media->path;

        try {
            $this->library->replace($media, $this->upload('<svg xmlns="http://www.w3.org/2000/svg"/>', 'evil.png'));
            $this->fail('The file was accepted.');
        } catch (InvalidMedia) {
        }

        $this->assertSame($path, $media->refresh()->path);
        $this->assertEqualsCanonicalizing($files, Storage::disk('public')->allFiles());
    }

    private function makeVariants(): PendingCommand
    {
        $command = $this->artisan('media:variants');

        if (! $command instanceof PendingCommand) {
            $this->fail('The command ran outside the test.');
        }

        return $command;
    }

    private function assertRefused(callable $store, ?string $message = null): void
    {
        try {
            $store();
            $this->fail('The upload was accepted.');
        } catch (InvalidMedia $e) {
            if ($message !== null) {
                $this->assertStringContainsString($message, $e->getMessage());
            }
        }

        $this->assertSame(0, Media::count());
        $this->assertSame([], Storage::disk('public')->allFiles());
    }

    /**
     * @param  'jpeg'|'png'|'webp'|'gif'  $format
     * @param  int<1, max>  $width
     * @param  int<1, max>  $height
     */
    private function image(string $format, int $width = 40, int $height = 30): string
    {
        $image = imagecreatetruecolor($width, $height);
        $this->assertNotFalse($image);
        imagefill($image, 0, 0, (int) imagecolorallocate($image, 84, 38, 165));

        ob_start();
        match ($format) {
            'jpeg' => imagejpeg($image),
            'png' => imagepng($image),
            'webp' => imagewebp($image),
            'gif' => imagegif($image),
        };

        return (string) ob_get_clean();
    }

    private function upload(string $content, string $name = 'image.png'): UploadedFile
    {
        return UploadedFile::fake()->createWithContent($name, $content);
    }
}
