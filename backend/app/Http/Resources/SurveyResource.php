<?php

namespace App\Http\Resources;

use App\Models\SurveyTranslation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A survey's invitation in one language.
 *
 * @mixin SurveyTranslation
 */
class SurveyResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            /** Changes with every new survey: the site uses it to know which one a reader has already opened. */
            'id' => $this->survey_id,
            'locale' => $this->locale,
            'title' => $this->title,
            'text' => $this->text,
            /** The form, on an outside service (https). */
            'url' => $this->url,
            /**
             * When the site stops showing it; null if it has no end.
             *
             * @format date-time
             */
            'ends_at' => $this->survey->ends_at?->toIso8601String(),
        ];
    }
}
