<?php

namespace App\Http\Controllers\Api;

use App\Enums\Locale;
use App\Http\Controllers\Controller;
use App\Http\Resources\SurveyResource;
use App\Models\Survey;
use App\Models\SurveyTranslation;
// Documentation only (Scramble is a development dependency); PHP does not load
// attribute classes unless something reads them.
use Dedoc\Scramble\Attributes\Response as DocumentedResponse;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

/**
 * The survey the site invites readers to: the newest current one that has this
 * language. None is a 200 with data null, so the site caches "no survey" too.
 */
class SurveyController extends Controller
{
    #[DocumentedResponse(429, 'Too many requests from this visitor; retry after the number of seconds in Retry-After.', type: 'array{message: string}')]
    public function __invoke(Locale $locale): JsonResponse
    {
        $translation = SurveyTranslation::query()
            ->where('locale', $locale)
            ->whereHas('survey', fn (Builder $q) => $q->current())
            ->join('surveys', 'surveys.id', '=', 'survey_translations.survey_id')
            ->orderByDesc('surveys.updated_at')
            ->orderByDesc('surveys.id')
            ->select('survey_translations.*')
            ->with('survey')
            ->first();

        return response()->json([
            'data' => $translation === null ? null : new SurveyResource($translation),
        ]);
    }
}
