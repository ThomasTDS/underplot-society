<?php

namespace App\Models;

use App\Enums\Locale;
use Database\Factories\SurveyTranslationFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A survey's invitation in one language, and the form's address in that language.
 *
 * @property int $id
 * @property int $survey_id
 * @property Locale $locale
 * @property string $title
 * @property string $text
 * @property string $url
 * @property-read Survey $survey
 */
#[Fillable(['locale', 'title', 'text', 'url'])]
class SurveyTranslation extends Model
{
    /** @use HasFactory<SurveyTranslationFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'locale' => Locale::class,
        ];
    }

    /**
     * @return BelongsTo<Survey, $this>
     */
    public function survey(): BelongsTo
    {
        return $this->belongsTo(Survey::class);
    }
}
