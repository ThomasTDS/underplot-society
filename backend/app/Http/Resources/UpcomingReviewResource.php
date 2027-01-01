<?php

namespace App\Http\Resources;

use App\Models\ReviewTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A scheduled review as a teaser: what the "coming soon" card shows, and nothing to
 * open it with (no slug, no verdict, no text), and when it comes out. Expects the translation to be
 * loaded with review.cover.translations limited to its language.
 *
 * @mixin ReviewTranslation
 */
class UpcomingReviewResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'number' => $this->review->number,
            'category' => $this->review->category,
            'title' => $this->title,
            'summary' => $this->summary,
            /**
             * When it comes out, as set in the panel.
             *
             * @format date-time
             */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($this->review->cover),
            'facts' => new ReviewFactsResource($this->resource),
        ];
    }
}
