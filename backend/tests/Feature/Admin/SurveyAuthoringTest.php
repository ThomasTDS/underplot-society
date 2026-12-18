<?php

namespace Tests\Feature\Admin;

use App\Enums\Locale;
use App\Filament\Resources\Surveys\Pages\CreateSurvey;
use App\Models\Survey;
use App\Models\User;
use Closure;
use Filament\Forms\Components\Repeater;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * A survey is written in the panel in the three languages, each with its form's
 * address, and turned on or off there.
 */
class SurveyAuthoringTest extends TestCase
{
    use RefreshDatabase;

    private Closure $undoRepeaterFake;

    protected function setUp(): void
    {
        parent::setUp();
        $this->undoRepeaterFake = Repeater::fake();
        $this->actingAs(User::factory()->withTwoFactor()->create());
    }

    protected function tearDown(): void
    {
        ($this->undoRepeaterFake)();
        parent::tearDown();
    }

    /**
     * @return array<string, mixed>
     */
    private function formData(string $url = 'https://forms.example.com/s'): array
    {
        return [
            'name' => 'Reader survey',
            'active' => true,
            'translations' => array_map(fn (Locale $locale) => [
                'locale' => $locale->value,
                'title' => "Title {$locale->value}",
                'text' => 'Five questions, two minutes.',
                'url' => "{$url}/{$locale->value}",
            ], Locale::cases()),
        ];
    }

    public function test_a_survey_is_created_and_shows_on_the_site(): void
    {
        Livewire::test(CreateSurvey::class)
            ->fillForm($this->formData())
            ->call('create')
            ->assertHasNoFormErrors();

        $survey = Survey::sole();
        $this->assertTrue($survey->active);
        $this->assertSame(3, $survey->translations()->count());
        $this->getJson('/api/v1/es/survey')->assertJsonPath('data.title', 'Title es');
    }

    public function test_only_https_addresses_are_accepted(): void
    {
        Livewire::test(CreateSurvey::class)
            ->fillForm($this->formData('http://forms.example.com/s'))
            ->call('create')
            ->assertHasFormErrors(['translations.0.url']);

        Livewire::test(CreateSurvey::class)
            ->fillForm($this->formData('javascript:alert(1)//'))
            ->call('create')
            ->assertHasFormErrors(['translations.0.url']);

        $this->assertSame(0, Survey::count());
    }

    public function test_the_panel_lists_surveys(): void
    {
        $this->get('/admin/surveys')->assertOk();
        $this->get('/admin/surveys/create')->assertOk();
    }
}
