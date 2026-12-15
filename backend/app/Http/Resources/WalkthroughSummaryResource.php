<?php

namespace App\Http\Resources;

use App\Models\WalkthroughTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A walkthrough in one language, as shown in lists. Expects the translation to be
 * loaded with walkthrough.cover.translations limited to its language.
 *
 * @mixin WalkthroughTranslation
 */
class WalkthroughSummaryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /**
             * The walkthrough's number ("Nº 001"), the same in every language and
             * counted apart from the articles. Null until it is first published.
             */
            'number' => $this->walkthrough->number,
            'slug' => $this->slug,
            'locale' => $this->locale,
            'title' => $this->title,
            /** The game's synopsis. */
            'summary' => $this->summary,
            /** @format date-time */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($this->walkthrough->cover),
            'platform' => $this->walkthrough->platform,
            /** One or two genres, in this language. */
            'genres' => $this->genreList(),
        ];
    }
}
