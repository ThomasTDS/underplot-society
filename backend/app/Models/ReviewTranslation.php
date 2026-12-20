<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use Carbon\CarbonImmutable;
use Database\Factories\ReviewTranslationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One language version of a review.
 *
 * @property int $id
 * @property int $review_id
 * @property Locale $locale
 * @property string $slug
 * @property string $title
 * @property string $summary Shown in the cards
 * @property list<string>|null $genres Games only
 * @property string $body Markdown
 * @property PublicationStatus $status
 * @property CarbonImmutable|null $published_at
 * @property string|null $seo_title
 * @property string|null $seo_description
 * @property-read Review $review
 */
#[Fillable([
    'locale', 'slug', 'title', 'summary', 'genres', 'body', 'status', 'published_at',
    'seo_title', 'seo_description',
])]
class ReviewTranslation extends Model
{
    /** @use HasFactory<ReviewTranslationFactory> */
    use HasFactory;

    /** One or two genres per game review. */
    public const MAX_GENRES = 2;

    protected static function booted(): void
    {
        // Published without a date means published now.
        static::saving(function (self $translation) {
            if ($translation->status === PublicationStatus::Published && $translation->published_at === null) {
                $translation->published_at = CarbonImmutable::now();
            }
        });

        // The first publication numbers the review.
        static::saved(function (self $translation) {
            if ($translation->status === PublicationStatus::Published) {
                $translation->review->assignNumber();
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
     * @return BelongsTo<Review, $this>
     */
    public function review(): BelongsTo
    {
        return $this->belongsTo(Review::class);
    }
}
