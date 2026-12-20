<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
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
 * @property string $summary For search results and the "coming soon" card
 * @property string $verdict One sentence
 * @property string|null $genre Video games only
 * @property string|null $product Card games and tabletop RPG
 * @property string|null $format Card games only
 * @property string $body Markdown
 * @property PublicationStatus $status
 * @property CarbonImmutable|null $published_at
 * @property string|null $seo_title
 * @property string|null $seo_description
 * @property-read Review $review
 */
#[Fillable([
    'locale', 'slug', 'title', 'summary', 'verdict', 'genre', 'product', 'format', 'body', 'status', 'published_at',
    'seo_title', 'seo_description',
])]
class ReviewTranslation extends Model
{
    /** @use HasFactory<ReviewTranslationFactory> */
    use HasFactory;

    protected static function booted(): void
    {
        // Published without a date means published now. Entries the review's kind does
        // not have are dropped.
        static::saving(function (self $translation) {
            $category = $translation->review->category;
            if ($category !== ReviewCategory::Videogames) {
                $translation->genre = null;
            }
            if ($category === ReviewCategory::Videogames) {
                $translation->product = null;
            }
            if ($category !== ReviewCategory::CardGames) {
                $translation->format = null;
            }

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
     * @return BelongsTo<Review, $this>
     */
    public function review(): BelongsTo
    {
        return $this->belongsTo(Review::class);
    }
}
