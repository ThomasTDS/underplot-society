<?php

namespace Database\Factories;

use App\Models\Walkthrough;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Walkthrough>
 */
class WalkthroughFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'cover_media_id' => null,
            'platform' => 'PlayStation',
        ];
    }
}
