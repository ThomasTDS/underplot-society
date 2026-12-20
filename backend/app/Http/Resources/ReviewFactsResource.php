<?php

namespace App\Http\Resources;

use App\Models\ReviewTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A review's fact sheet in one language. Any entry but the game may be null (not
 * filled in, or not one the review's kind has): the site shows only those set.
 *
 * @mixin ReviewTranslation
 */
class ReviewFactsResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $review = $this->review;

        return [
            /** The game's name, or the brand of the card game or RPG. */
            'game' => $review->game,
            /** Video games only. */
            'platform' => $review->platform,
            /** Video games only, in this language. */
            'genre' => $this->genre,
            /** Only a year ("1998") or a full date ("1994-03-12"), as entered. */
            'release' => $review->release,
            'developer' => $review->developer,
            /** Publisher of a video game; publishing house of a card game or RPG. */
            'publisher' => $review->publisher,
            /** Card games and tabletop RPG, in this language: the item reviewed. */
            'product' => $this->product,
            /** Card games only, in this language. */
            'format' => $this->format,
        ];
    }
}
