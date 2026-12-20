<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Support\SiteCache;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\ReviewFactory;
use DomainException;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * What the language versions of a review share: its kind (video games, card games or
 * tabletop RPG), its number (its own sequence), cover, and the fact sheet's proper
 * names. Text, verdict, the translatable entries, slug and publication state live in
 * ReviewTranslation. Publishing works as it does for walkthroughs.
 *
 * @property int $id
 * @property ReviewCategory $category
 * @property int|null $number "Nº 003"; given on the first publication
 * @property int|null $cover_media_id
 * @property string $game The game's name, or the brand of the card game or RPG
 * @property string|null $platform Video games only
 * @property string|null $release "1998" or "1994-03-12"
 * @property string|null $developer
 * @property string|null $publisher
 * @property-read Media|null $cover
 */
#[Fillable(['category', 'number', 'cover_media_id', 'game', 'platform', 'release', 'developer', 'publisher'])]
class Review extends Model
{
    /** @use HasFactory<ReviewFactory> */
    use HasFactory;

    /** A year, or a full date: what the release accepts. */
    public const RELEASE_PATTERN = '/^\d{4}(-\d{2}-\d{2})?$/';

    protected static function booted(): void
    {
        // Only video games have a platform.
        static::saving(function (self $review) {
            if ($review->category !== ReviewCategory::Videogames) {
                $review->platform = null;
            }
        });

        // Moved to another kind: its translations drop the entries the new kind lacks.
        static::saved(function (self $review) {
            if ($review->wasChanged('category')) {
                $review->translations()->get()->each->save();
            }
        });
    }

    /** Whether $value is a year or a real calendar date. */
    public static function isRelease(?string $value): bool
    {
        if ($value === null || preg_match(self::RELEASE_PATTERN, $value) !== 1) {
            return false;
        }
        if (strlen($value) === 4) {
            return true;
        }
        [$year, $month, $day] = array_map('intval', explode('-', $value));

        return checkdate($month, $day, $year);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'category' => ReviewCategory::class,
        ];
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /**
     * @return HasMany<ReviewTranslation, $this>
     */
    public function translations(): HasMany
    {
        return $this->hasMany(ReviewTranslation::class);
    }

    /**
     * Languages this review has no translation in yet.
     *
     * @return list<Locale>
     */
    public function missingLocales(): array
    {
        $present = $this->translations()->pluck('locale')->map(fn ($l) => $l instanceof Locale ? $l : Locale::from($l));

        return array_values(array_filter(
            Locale::cases(),
            fn (Locale $locale) => ! $present->contains($locale),
        ));
    }

    /**
     * Publishes every translation, now or at $at (scheduling); refuses a review
     * missing a language. Publishing now keeps the original date of a translation
     * published before.
     *
     * @throws DomainException when a translation is missing
     */
    public function publish(?CarbonInterface $at = null): void
    {
        $missing = $this->missingLocales();

        if ($missing !== []) {
            throw new DomainException('Missing translations: '.implode(', ', array_map(fn (Locale $l) => $l->value, $missing)).'.');
        }

        $now = CarbonImmutable::now();

        DB::transaction(function () use ($at, $now) {
            foreach ($this->translations()->get() as $translation) {
                $keepsDate = $at === null && $translation->published_at !== null && $translation->published_at->lessThanOrEqualTo($now);

                $translation->status = PublicationStatus::Published;
                $translation->published_at = $keepsDate ? $translation->published_at : CarbonImmutable::instance($at ?? $now);
                $translation->save();
            }
        });
    }

    /**
     * Gives the review the next number in its own sequence, unless it has one.
     */
    public function assignNumber(): void
    {
        if ($this->number !== null) {
            return;
        }

        DB::transaction(function () {
            // Locks the row with the highest number (Postgres refuses FOR UPDATE with
            // max()); the unique index is the last guard.
            $last = static::query()->whereNotNull('number')->orderByDesc('number')->lockForUpdate()->value('number');
            $this->number = ((int) $last) + 1;
            $this->save();
        });
    }

    /**
     * Takes every translation off the site (back to draft), keeping the date.
     */
    public function unpublish(): void
    {
        $this->translations()->update(['status' => PublicationStatus::Draft]);
        // A bulk update fires no model events: tell the site directly.
        app(SiteCache::class)->forgetReview($this);
    }
}
