<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use Carbon\CarbonImmutable;
use Database\Factories\WalkthroughTranslationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One language version of a walkthrough.
 *
 * @property int $id
 * @property int $walkthrough_id
 * @property Locale $locale
 * @property string $slug
 * @property string $title
 * @property string $summary The game's synopsis
 * @property list<string>|null $genres
 * @property string $body Markdown
 * @property PublicationStatus $status
 * @property CarbonImmutable|null $published_at
 * @property string|null $seo_title
 * @property string|null $seo_description
 * @property-read Walkthrough $walkthrough
 */
#[Fillable([
    'locale', 'slug', 'title', 'summary', 'genres', 'body', 'status', 'published_at',
    'seo_title', 'seo_description',
])]
class WalkthroughTranslation extends Model
{
    /** @use HasFactory<WalkthroughTranslationFactory> */
    use HasFactory;

    /** One or two genres per walkthrough. */
    public const MAX_GENRES = 2;

    protected static function booted(): void
    {
        // Published without a date means published now.
        static::saving(function (self $translation) {
            if ($translation->status === PublicationStatus::Published && $translation->published_at === null) {
                $translation->published_at = CarbonImmutable::now();
            }
        });

        // The first publication numbers the walkthrough.
        static::saved(function (self $translation) {
            if ($translation->status === PublicationStatus::Published) {
                $translation->walkthrough->assignNumber();
            }
        });
    }

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => 'draft',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'locale' => Locale::class,
            'status' => PublicationStatus::class,
            'published_at' => 'immutable_datetime',
            'genres' => 'array',
        ];
    }

    /**
     * What readers may see: published, with a publication time that has arrived.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function visible(Builder $query): void
    {
        $query->where('status', PublicationStatus::Published)
            ->whereNotNull('published_at')
            ->where('published_at', '<=', now());
    }

    /**
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function inLocale(Builder $query, Locale $locale): void
    {
        $query->where('locale', $locale);
    }

    /**
     * The genres, trimmed, without blanks, at most two.
     *
     * @return list<string>
     */
    public function genreList(): array
    {
        $genres = array_values(array_filter(
            array_map(fn ($g) => trim((string) $g), $this->genres ?? []),
            fn (string $g) => $g !== '',
        ));

        return array_slice($genres, 0, self::MAX_GENRES);
    }

    /**
     * @return BelongsTo<Walkthrough, $this>
     */
    public function walkthrough(): BelongsTo
    {
        return $this->belongsTo(Walkthrough::class);
    }
}
