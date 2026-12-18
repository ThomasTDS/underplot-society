<?php

namespace Database\Factories;

use App\Enums\Locale;
use App\Models\Survey;
use App\Models\SurveyTranslation;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<SurveyTranslation>
 */
class SurveyTranslationFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'survey_id' => Survey::factory(),
            'locale' => Locale::En,
            'title' => fake()->sentence(4),
            'text' => fake()->sentence(12),
            'url' => 'https://forms.example.com/'.fake()->slug(2),
        ];
    }
}
