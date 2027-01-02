<?php

namespace App\Http\Requests;

use App\Enums\ReviewCategory;
use App\Http\Requests\Concerns\HasSearchTerm;
use App\Http\Requests\Concerns\HasShortFirstPage;
use Illuminate\Foundation\Http\FormRequest;

class ListReviewsRequest extends FormRequest
{
    use HasSearchTerm;
    use HasShortFirstPage;

    public const DEFAULT_PER_PAGE = 12;

    public const MAX_PER_PAGE = 50;

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            ...$this->searchRules(),
            ...$this->firstPageRules(),
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE],
            // Only reviews of these categories, separated by commas; all of them when absent.
            'category' => ['sometimes', 'string', function (string $attribute, mixed $value, \Closure $fail) {
                foreach (explode(',', (string) $value) as $category) {
                    if (ReviewCategory::tryFrom($category) === null) {
                        $fail('Unknown category: '.$category.'.');
                    }
                }
            }],
        ];
    }

    public function page(): int
    {
        return $this->integer('page', 1);
    }

    /**
     * The categories asked for, each once; empty for all of them.
     *
     * @return list<ReviewCategory>
     */
    public function categories(): array
    {
        $value = $this->string('category')->toString();
        if ($value === '') {
            return [];
        }

        return array_values(array_unique(array_map(ReviewCategory::from(...), explode(',', $value)), SORT_REGULAR));
    }

    public function perPage(): int
    {
        return $this->integer('per_page', self::DEFAULT_PER_PAGE);
    }
}
