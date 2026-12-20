<?php

namespace App\Http\Requests;

use App\Enums\ReviewCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ListReviewsRequest extends FormRequest
{
    public const DEFAULT_PER_PAGE = 12;

    public const MAX_PER_PAGE = 50;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE],
            // Only reviews of this category; all of them when absent.
            'category' => ['sometimes', 'string', Rule::enum(ReviewCategory::class)],
        ];
    }

    public function page(): int
    {
        return $this->integer('page', 1);
    }

    public function category(): ?ReviewCategory
    {
        return $this->enum('category', ReviewCategory::class);
    }

    public function perPage(): int
    {
        return $this->integer('per_page', self::DEFAULT_PER_PAGE);
    }
}
