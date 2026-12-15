<?php

namespace App\Http\Resources;

use App\Models\WalkthroughTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A scheduled walkthrough as a teaser: what the "coming soon" card shows, and nothing
 * that would let it be read early (no slug, no text). Expects the translation to be
 * loaded with walkthrough.cover.translations limited to its language.
 *
 * @mixin WalkthroughTranslation
 */
class UpcomingWalkthroughResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** The number it will have ("Nº 002"); null if it has none yet. */
            'number' => $this->walkthrough->number,
            'locale' => $this->locale,
            'title' => $this->title,
            /** The game's synopsis. */
            'summary' => $this->summary,
            /**
             * When it comes out, as set in the panel.
             *
             * @format date-time
             */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($this->walkthrough->cover),
            'platform' => $this->walkthrough->platform,
            /** One or two genres, in this language. */
            'genres' => $this->genreList(),
        ];
    }
}
