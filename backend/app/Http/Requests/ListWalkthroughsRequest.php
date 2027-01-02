<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSearchTerm;
use App\Http\Requests\Concerns\HasShortFirstPage;
use App\Models\ArticleTranslation;
use Illuminate\Foundation\Http\FormRequest;

class ListWalkthroughsRequest extends FormRequest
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
            // Only walkthroughs of these platforms ("super-nintendo", as the list's meta
            // gives them), separated by commas; all of them when absent.
            'platform' => ['bail', 'sometimes', 'string', 'max:500', function (string $attribute, mixed $value, \Closure $fail) {
                foreach (explode(',', (string) $value) as $slug) {
                    if (preg_match(ArticleTranslation::SLUG_PATTERN, $slug) !== 1) {
                        $fail('Not a platform: '.$slug.'.');

                        return;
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
     * The platforms asked for (slugs), each once; empty for all of them.
     *
     * @return list<string>
     */
    public function platforms(): array
    {
        $value = $this->string('platform')->toString();

        return $value === '' ? [] : array_values(array_unique(explode(',', $value)));
    }

    public function perPage(): int
    {
        return $this->integer('per_page', self::DEFAULT_PER_PAGE);
    }
}
