<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Support\SiteCache;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\WalkthroughFactory;
use DomainException;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * What the language versions of a walkthrough share: its number (its own sequence,
 * not the articles'), cover, and the game's details that read the same in every
 * language. Text, synopsis, genres, slug and publication state live in
 * WalkthroughTranslation. Publishing works as it does for articles.
 *
 * @property int $id
 * @property int|null $number "Nº 003"; given on the first publication
 * @property int|null $cover_media_id
 * @property string|null $platform
 * @property string|null $developer
 * @property string|null $publisher
 * @property int|null $release_year
 * @property string|null $alternative_names
 * @property string|null $franchise
 * @property-read Media|null $cover
 */
#[Fillable([
    'number', 'cover_media_id', 'platform', 'developer', 'publisher', 'release_year',
    'alternative_names', 'franchise',
])]
class Walkthrough extends Model
{
    /** @use HasFactory<WalkthroughFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Media, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /**
     * @return HasMany<WalkthroughTranslation, $this>
     */
    public function translations(): HasMany
    {
        return $this->hasMany(WalkthroughTranslation::class);
    }

    /**
     * Languages this walkthrough has no translation in yet.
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
     * Publishes every translation, now or at $at (scheduling); refuses a walkthrough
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
     * Gives the walkthrough the next number in its own sequence, unless it has one.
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
        app(SiteCache::class)->forgetWalkthrough($this);
    }
}
