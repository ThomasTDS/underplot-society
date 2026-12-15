<?php

namespace Tests\Feature\Content;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use DomainException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WalkthroughPublishingTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->freezeSecond();
    }

    public function test_publishing_needs_the_three_languages(): void
    {
        $walkthrough = Walkthrough::factory()->create();
        WalkthroughTranslation::factory()->for($walkthrough)->create();

        $this->expectException(DomainException::class);
        $this->expectExceptionMessage('Missing translations: pt-br, es.');

        $walkthrough->publish();
    }

    public function test_publishing_numbers_the_walkthrough_once_in_its_own_sequence(): void
    {
        $first = $this->inThreeLanguages('a');
        $second = $this->inThreeLanguages('b');

        $second->publish();
        $first->publish();
        $first->unpublish();
        $first->publish();

        $this->assertSame(1, $second->fresh()?->number);
        $this->assertSame(2, $first->fresh()?->number);
    }

    public function test_publishing_now_keeps_an_earlier_date_and_scheduling_sets_it(): void
    {
        $walkthrough = $this->inThreeLanguages('a');
        $walkthrough->publish(now()->addDay());
        $this->assertTrue($walkthrough->translations()->get()->every(fn ($t) => $t->published_at?->equalTo(now()->addDay()) === true));

        $walkthrough->unpublish();
        $this->assertSame(3, $walkthrough->translations()->where('status', PublicationStatus::Draft)->count());

        $this->travel(2)->days();
        $walkthrough->publish();
        $this->assertTrue($walkthrough->translations()->get()->every(fn ($t) => $t->published_at?->equalTo(now()->subDay()) === true));
    }

    public function test_at_most_two_genres_are_shown_without_blanks(): void
    {
        $translation = WalkthroughTranslation::factory()->make(['genres' => [' ', 'RPG', ' Action ', 'Puzzle']]);
        $this->assertSame(['RPG', 'Action'], $translation->genreList());

        $translation->genres = null;
        $this->assertSame([], $translation->genreList());
    }

    private function inThreeLanguages(string $prefix): Walkthrough
    {
        $walkthrough = Walkthrough::factory()->create();
        foreach (Locale::cases() as $locale) {
            WalkthroughTranslation::factory()->for($walkthrough)->create(['locale' => $locale, 'slug' => "{$prefix}-{$locale->value}"]);
        }

        return $walkthrough;
    }
}
