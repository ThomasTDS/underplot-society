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
        $review = $this->review;

        return [
            /**
             * The review's number ("Nº 001"), the same in every language and counted
             * apart from articles and walkthroughs. Null until it is first published.
             */
            'number' => $review->number,
            /** games, cardgame or rpg: also the address segment (/reviews/games). */
            'category' => $review->category,
            'slug' => $this->slug,
            'locale' => $this->locale,
            'title' => $this->title,
            'summary' => $this->summary,
            /** @format date-time */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($review->cover),
            /**
             * What the card shows next to the title: the platform (games), the card
             * game (card games) or the rules system (tabletop RPG). Null when not filled in.
             */
            'label' => $review->cardLabel(),
        ];
    }
}
