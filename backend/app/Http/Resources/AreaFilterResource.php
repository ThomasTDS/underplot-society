<?php

namespace App\Http\Resources;

use App\Models\Area;
use App\Models\AreaTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * An area in the article filter: its name in one language and how many of its
 * articles are out in that language.
 *
 * @mixin AreaTranslation
 */
class AreaFilterResource extends JsonResource
{
    public int $published = 0;

    /**
     * The area in the language its translations were loaded in, with the count loaded
     * as "published"; null when it has no translation in that language.
     */
    public static function forLanguage(Area $area): ?self
    {
        $translation = $area->translations->first();
        if ($translation === null) {
            return null;
        }
        $resource = new self($translation);
        $resource->published = (int) $area->getAttribute('published');

        return $resource;
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'slug' => $this->slug,
            'name' => $this->name,
            /**
             * How many of its articles are out in this language.
             *
             * @var int
             */
            'published' => $this->published,
        ];
    }
}
