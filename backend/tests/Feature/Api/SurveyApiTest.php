<?php

namespace Tests\Feature\Api;

use App\Enums\Locale;
use App\Models\Survey;
use App\Models\SurveyTranslation;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class SurveyApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
    }

    /**
     * @param  array<string, mixed>  $attributes
     * @param  list<Locale>  $locales
     */
    private function survey(array $attributes = [], array $locales = [Locale::En, Locale::PtBr, Locale::Es]): Survey
    {
        $survey = Survey::factory()->create($attributes);
        foreach ($locales as $locale) {
            SurveyTranslation::factory()->for($survey)->create([
                'locale' => $locale,
                'title' => "Survey {$locale->value}",
                'url' => "https://forms.example.com/{$survey->id}/{$locale->value}",
            ]);
        }

        return $survey;
    }

    public function test_no_survey_is_data_null(): void
    {
        $this->getJson('/api/v1/en/survey')->assertOk()->assertExactJson(['data' => null]);
    }

    public function test_the_current_survey_in_the_language(): void
    {
        $survey = $this->survey(['ends_at' => now()->addDay()]);

        $this->getJson('/api/v1/pt-br/survey')
            ->assertOk()
            ->assertJsonPath('data.id', $survey->id)
            ->assertJsonPath('data.locale', 'pt-br')
            ->assertJsonPath('data.title', 'Survey pt-br')
            ->assertJsonPath('data.url', "https://forms.example.com/{$survey->id}/pt-br")
            ->assertJsonPath('data.ends_at', now()->addDay()->toIso8601String())
            ->assertJsonMissingPath('data.name');
    }

    public function test_an_inactive_or_ended_survey_is_not_shown(): void
    {
        $this->survey(['active' => false]);
        $this->survey(['ends_at' => now()]);

        $this->getJson('/api/v1/en/survey')->assertExactJson(['data' => null]);
    }

    public function test_a_survey_without_the_language_is_not_shown_in_it(): void
    {
        $this->survey([], [Locale::PtBr]);

        $this->getJson('/api/v1/en/survey')->assertExactJson(['data' => null]);
        $this->getJson('/api/v1/pt-br/survey')->assertJsonPath('data.locale', 'pt-br');
    }

    public function test_the_most_recently_saved_current_survey_wins(): void
    {
        $older = $this->survey();
        $this->travel(1)->minutes();
        $newer = $this->survey();

        $this->getJson('/api/v1/en/survey')->assertJsonPath('data.id', $newer->id);

        $this->travel(1)->minutes();
        $older->touch();
        $this->getJson('/api/v1/en/survey')->assertJsonPath('data.id', $older->id);
    }
}
