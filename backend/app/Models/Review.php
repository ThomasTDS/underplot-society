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
 * What the language versions of a review share: its category (games, card games or
 * tabletop RPG), its number (its own sequence), cover, and the details that read the
 * same in every language; which details apply depends on the category. Text, genres,
 * slug and publication state live in ReviewTranslation. Publishing works as it does
 * for walkthroughs.
 *
 * @property int $id
 * @property ReviewCategory $category
 * @property int|null $number "Nº 003"; given on the first publication
 * @property int|null $cover_media_id
 * @property string|null $platform Games
 * @property string|null $developer Games
 * @property string|null $card_game Card games, such as Magic: The Gathering
 * @property string|null $card_set Card games: the set reviewed
 * @property string|null $rpg_system Tabletop RPG: the rules system
 * @property string|null $publisher Games and tabletop RPG
 * @property int|null $release_year Games and tabletop RPG
 * @property-read Media|null $cover
 */
#[Fillable([
    'category', 'number', 'cover_media_id', 'platform', 'developer', 'card_game', 'card_set',
    'rpg_system', 'publisher', 'release_year',
])]
class Review extends Model
{
    /** @use HasFactory<ReviewFactory> */
    use HasFactory;

    /** The details each category uses; the others are emptied on save. */
    public const DETAILS = [
        'games' => ['platform', 'developer', 'publisher', 'release_year'],
        'cardgame' => ['card_game', 'card_set'],
        'rpg' => ['rpg_system', 'publisher', 'release_year'],
    ];

    protected static function booted(): void
    {
        // A review moved to another category keeps no details of the old one.
        static::saving(function (self $review) {
            $kept = self::DETAILS[$review->category->value];
            foreach (array_unique(array_merge(...array_values(self::DETAILS))) as $field) {
                if (! in_array($field, $kept, true)) {
                    $review->{$field} = null;
                }
            }
        });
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
     * What the cards show next to the title: the platform of a game, the card game,
     * or the rules system of a tabletop RPG.
     */
    public function cardLabel(): ?string
    {
        $label = match ($this->category) {
            ReviewCategory::Games => $this->platform,
            ReviewCategory::Cardgame => $this->card_game,
            ReviewCategory::Rpg => $this->rpg_system,
        };

        return filled($label) ? $label : null;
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
