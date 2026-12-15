<?php

namespace App\Http\Resources;

use App\Models\WalkthroughTranslation;
use App\Support\Markdown;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A full walkthrough in one language. Expects what WalkthroughSummaryResource
 * expects, plus walkthrough.translations holding only the visible translations.
 *
 * @mixin WalkthroughTranslation
 */
class WalkthroughResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $walkthrough = $this->walkthrough;
        $body = Markdown::withContents($this->body);

        return [
            /**
             * The walkthrough's number ("Nº 001"), the same in every language and
             * counted apart from the articles. Null until it is first published.
             */
            'number' => $walkthrough->number,
            'slug' => $this->slug,
            'locale' => $this->locale,
            'title' => $this->title,
            /** The game's synopsis. */
            'summary' => $this->summary,
            /** @format date-time */
            'published_at' => $this->published_at?->toIso8601String(),
            'cover' => CoverResource::forLanguage($walkthrough->cover),
            /**
             * The game's details. Any of them may be null (not filled in the panel):
             * the page shows only the ones that are set.
             */
            'game' => [
                'platform' => $walkthrough->platform,
                /** One or two genres, in this language. */
                'genres' => $this->genreList(),
                'developer' => $walkthrough->developer,
                'publisher' => $walkthrough->publisher,
                'release_year' => $walkthrough->release_year,
                'franchise' => $walkthrough->franchise,
                /** Other names the game is known by, as written in the panel. */
                'alternative_names' => $walkthrough->alternative_names,
            ],
            /** Markdown. */
            'body' => $this->body,
            /**
             * The body as HTML, sanitized on the server (App\Support\Markdown).
             * Headings start at h2; every h2 and h3 has an id, the one used in toc.
             */
            'body_html' => $body['html']->toHtml(),
            /**
             * The table of contents, in order and with no limit: each h2 of the body
             * is a chapter, and the h3 that follow it are its parts. Ids point at the
             * headings in body_html.
             *
             * @var list<array{id: string, title: string, children: list<array{id: string, title: string}>}>
             */
            'toc' => $body['toc'],
            'seo' => [
                'title' => $this->seo_title ?? $this->title,
                'description' => $this->seo_description ?? $this->summary,
            ],
            /** @format date-time */
            'updated_at' => $this->updated_at?->toIso8601String(),
            /**
             * Slug of this walkthrough in each language it is published in, keyed by
             * language, for the language switcher and hreflang links.
             *
             * @var array<string, string>
             */
            'translations' => $walkthrough->translations
                ->sortBy(fn (WalkthroughTranslation $t) => $t->locale->value)
                ->mapWithKeys(fn (WalkthroughTranslation $t) => [$t->locale->value => $t->slug])
                ->all(),
        ];
    }
}
