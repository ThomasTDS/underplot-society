<?php

namespace App\Http\Resources;

use App\Enums\ReviewCategory;
use App\Models\ReviewTranslation;
use App\Support\Markdown;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A full review in one language. Expects what ReviewSummaryResource expects, plus
 * review.translations holding only the visible translations.
 *
 * @mixin ReviewTranslation
 */
class ReviewResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $review = $this->review;

        return [
            ...(new ReviewSummaryResource($this->resource))->toArray($request),
            /**
             * The details shown at the top of the review. Which keys are set depends on
             * the category; any may be null (not filled in the panel), and the page
             * shows only the ones that are set.
             */
            'details' => [
                'platform' => $review->platform,
                /** Games only: one or two genres, in this language. */
                'genres' => $review->category === ReviewCategory::Games ? $this->genreList() : [],
                'developer' => $review->developer,
                'card_game' => $review->card_game,
                'card_set' => $review->card_set,
                'rpg_system' => $review->rpg_system,
                'publisher' => $review->publisher,
                'release_year' => $review->release_year,
            ],
            /** Markdown. */
            'body' => $this->body,
            /** The body as HTML, sanitized on the server (App\Support\Markdown); headings start at h2. */
            'body_html' => Markdown::toHtml($this->body, topHeading: 2)->toHtml(),
            'seo' => [
                'title' => $this->seo_title ?? $this->title,
                'description' => $this->seo_description ?? $this->summary,
            ],
            /** @format date-time */
            'updated_at' => $this->updated_at?->toIso8601String(),
            /**
             * Slug of this review in each language it is published in, keyed by
             * language, for the language switcher and hreflang links.
             *
             * @var array<string, string>
             */
            'translations' => $review->translations
                ->sortBy(fn (ReviewTranslation $t) => $t->locale->value)
                ->mapWithKeys(fn (ReviewTranslation $t) => [$t->locale->value => $t->slug])
                ->all(),
        ];
    }
}
