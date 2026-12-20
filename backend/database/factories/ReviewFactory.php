<?php

namespace Database\Factories;

use App\Enums\ReviewCategory;
use App\Models\Review;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Review>
 */
class ReviewFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'category' => ReviewCategory::Games,
            'cover_media_id' => null,
            'platform' => 'PlayStation',
        ];
    }
}
