<?php

namespace App\Models;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use Carbon\CarbonImmutable;
use Database\Factories\ArticleTranslationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One language version of an article.
 *
 * @property int $id
 * @property int $article_id
 * @property Locale $locale
 * @property string $slug
 * @property string $title
 * @property string $summary
 * @property string $body Markdown
 * @property list<array<string, mixed>>|null $facts The fact sheet as stored (see factSheet())
 * @property PublicationStatus $status
 * @property CarbonImmutable|null $published_at
 * @property string|null $seo_title
 * @property string|null $seo_description
 * @property-read Article $article
 */
#[Fillable([
    'locale', 'slug', 'title', 'summary', 'body', 'facts', 'status', 'published_at',
    'seo_title', 'seo_description',
])]
class ArticleTranslation extends Model
{
    /** @use HasFactory<ArticleTranslationFactory> */
    use HasFactory;

    /** Lowercase words separated by single hyphens; the same pattern the API routes accept. */
    public const SLUG_PATTERN = '/^[a-z0-9]+(?:-[a-z0-9]+)*$/';

    protected static function booted(): void
    {
        // Published without a date means published now.
        static::saving(function (self $translation) {
            if ($translation->status === PublicationStatus::Published && $translation->published_at === null) {
                $translation->published_at = CarbonImmutable::now();
            }
        });

        // The first publication numbers the article.
        static::saved(function (self $translation) {
            if ($translation->status === PublicationStatus::Published) {
                $translation->article->assignNumber();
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
            'facts' => 'array',
        ];
    }

    /**
     * What readers may see: published, with a publication time that has arrived.
     * Drafts and scheduled translations are left out.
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
     * The fact sheet as label and value pairs, skipping any half-filled row.
     *
     * @return list<array{label: string, value: string}>
     */
    public function factSheet(): array
    {
        $facts = [];
        foreach ($this->facts ?? [] as $fact) {
            $label = trim((string) ($fact['label'] ?? ''));
            $value = trim((string) ($fact['value'] ?? ''));
            if ($label !== '' && $value !== '') {
                $facts[] = ['label' => $label, 'value' => $value];
            }
        }

        return $facts;
    }

    /**
     * @return BelongsTo<Article, $this>
     */
    public function article(): BelongsTo
    {
        return $this->belongsTo(Article::class);
    }
}
