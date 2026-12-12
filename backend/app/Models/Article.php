<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Support\SiteCache;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Database\Factories\ArticleFactory;
use DomainException;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;

/**
 * What the language versions of an article share: its number, area and cover image.
 * Text, slug and publication state live in ArticleTranslation.
 *
 * @property int $id
 * @property int|null $number "Nº 003"; given on the first publication
 * @property int $area_id
 * @property int|null $cover_media_id
 * @property-read Area $area
 * @property-read Media|null $cover
 */
#[Fillable(['number', 'area_id', 'cover_media_id'])]
class Article extends Model
{
    /** @use HasFactory<ArticleFactory> */
    use HasFactory;

    /**
     * @return BelongsTo<Area, $this>
     */
    public function area(): BelongsTo
    {
        return $this->belongsTo(Area::class);
    }

    /**
     * @return BelongsTo<Media, $this>
     */
    public function cover(): BelongsTo
    {
        return $this->belongsTo(Media::class, 'cover_media_id');
    }

    /**
     * @return HasMany<ArticleTranslation, $this>
     */
    public function translations(): HasMany
    {
        return $this->hasMany(ArticleTranslation::class);
    }

    /**
     * Languages this article has no translation in yet.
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
     * Publishes every translation, now or at $at (scheduling). Every article goes out
     * in all three languages, so this refuses an article that is missing one.
     * Publishing now keeps the original date of a translation published before.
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
     * Gives the article the next number, unless it has one. Called when a translation
     * is published, so numbers follow the order articles first go out.
     */
    public function assignNumber(): void
    {
        if ($this->number !== null) {
            return;
        }

        DB::transaction(function () {
            // Locks the row with the highest number, so two publications at once wait for
            // each other (Postgres refuses FOR UPDATE with max()). The unique index is the
            // last guard.
            $last = static::query()->whereNotNull('number')->orderByDesc('number')->lockForUpdate()->value('number');
            $this->number = ((int) $last) + 1;
            $this->save();
        });
    }

    /**
     * Takes every translation off the site (back to draft). The publication date is
     * kept, so publishing again restores it.
     */
    public function unpublish(): void
    {
        $this->translations()->update(['status' => PublicationStatus::Draft]);
        // A bulk update fires no model events: tell the site directly.
        app(SiteCache::class)->forgetArticle($this);
    }
}
