<?php

namespace App\Http\Resources;

use App\Models\ArticleTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A scheduled article as a teaser: what the "coming soon" card shows, and nothing that
 * would let it be read early (no slug, no text, no fact sheet). Expects the translation
 * to be loaded with article.area.translations and article.cover.translations limited to
 * its language.
 *
 * @mixin ArticleTranslation
 */
class UpcomingArticleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** The number it will have ("Nº 004"); null if it has none yet. */
            'number' => $this->article->number,
            'locale' => $this->locale,
            'title' => $this->title,
            'summary' => $this->summary,
            /**
             * When it comes out, as set in the panel.
             *
             * @format date-time
             */
            'published_at' => $this->published_at?->toIso8601String(),
            'area' => AreaResource::forLanguage($this->article->area),
            'cover' => CoverResource::forLanguage($this->article->cover),
        ];
    }
}
