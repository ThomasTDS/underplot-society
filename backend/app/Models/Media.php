<?php

namespace App\Models;

use App\Enums\Locale;
use Database\Factories\MediaFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

/**
 * An uploaded image, stored by App\Media\MediaLibrary. Its alternative text, one per
 * language, lives in MediaTranslation.
 *
 * @property int $id
 * @property string $disk
 * @property string $path
 * @property string $mime_type
 * @property int $size_bytes
 * @property int|null $width
 * @property int|null $height
 * @property string|null $credit Who made or owns the image, in every language
 * @property list<array{path: string, width: int, height: int}>|null $variants Smaller copies, narrowest first
 */
#[Table('media')]
#[Fillable(['disk', 'path', 'mime_type', 'size_bytes', 'width', 'height', 'credit', 'variants'])]
class Media extends Model
{
    /** @use HasFactory<MediaFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        // The files go with the record. Articles using it as a cover keep going,
        // without a cover (the foreign key is set to null).
        static::deleted(fn (self $media) => Storage::disk($media->disk)->delete([
            $media->path,
            ...array_column($media->variants ?? [], 'path'),
        ]));
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['variants' => 'array'];
    }

    /**
     * @return HasMany<MediaTranslation, $this>
     */
    public function translations(): HasMany
    {
        return $this->hasMany(MediaTranslation::class);
    }

    /**
     * @return HasMany<Article, $this>
     */
    public function articles(): HasMany
    {
        return $this->hasMany(Article::class, 'cover_media_id');
    }

    public function url(): string
    {
        return Storage::disk($this->disk)->url($this->path);
    }

    /**
     * The smaller copies with their addresses, narrowest first.
     *
     * @return list<array{url: string, width: int, height: int}>
     */
    public function variantUrls(): array
    {
        return array_map(
            fn (array $variant) => ['url' => Storage::disk($this->disk)->url($variant['path']), 'width' => $variant['width'], 'height' => $variant['height']],
            $this->variants ?? [],
        );
    }

    /**
     * The address without the host (/storage/...), for an image inside an article's
     * text: it works on any host the site answers on, and the site's content
     * security policy allows images from its own host only.
     */
    public function relativeUrl(): string
    {
        return (string) parse_url($this->url(), PHP_URL_PATH);
    }

    public function altText(Locale $locale = Locale::En): ?string
    {
        return $this->translations->first(fn (MediaTranslation $t) => $t->locale === $locale)?->alt_text;
    }
}
