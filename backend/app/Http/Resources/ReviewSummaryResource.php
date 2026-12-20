<?php

namespace App\Http\Resources;

use App\Models\ReviewTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A review in one language, as shown in lists. Expects the translation to be loaded
 * with review.cover.translations limited to its language.
 *
 * @mixin ReviewTranslation
 */
class ReviewSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /**
             * The review's number ("Nº 001"), the same in every language and counted
             * apart from articles and walkthroughs. Null until it is first published.
             */
            'number' => $this->review->number,
            /** videogames, card-games or tabletop-rpg: also the filter's address segment. */
            'category' => $this->review->category,
            'slug' => $this->slug,
            'locale' => $this->locale,
            'title' => $this->title,
            'summary' => $this->summary,
            /** The verdict in one sentence. */
            'verdict' => $this->verdict,
            /**
             * When it came out; the site shows no date, it only stamps the newest "New".
             *
             * @format date-time
             */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($this->review->cover),
            'facts' => new ReviewFactsResource($this->resource),
        ];
    }
}
