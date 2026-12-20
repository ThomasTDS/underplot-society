<?php

namespace Database\Factories;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\Review;
use App\Models\ReviewTranslation;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ReviewTranslation>
 */
class ReviewTranslationFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $title = fake()->unique()->sentence(4);

        return [
            'review_id' => Review::factory(),
            'locale' => Locale::En,
            'slug' => Str::slug($title),
            'title' => rtrim($title, '.'),
            'summary' => fake()->paragraph(),
            'verdict' => 'A sample verdict in one sentence.',
            'body' => "## Chapter 1\n\n".fake()->paragraph()."\n\n## Chapter 2\n\n".fake()->paragraph(),
            'status' => PublicationStatus::Draft,
            'published_at' => null,
        ];
    }

    public function published(): static
    {
        return $this->state(fn () => [
            'status' => PublicationStatus::Published,
            'published_at' => now()->subDay(),
        ]);
    }
}
