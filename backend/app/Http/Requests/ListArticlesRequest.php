<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\HasSearchTerm;
use App\Http\Requests\Concerns\HasShortFirstPage;
use App\Models\AreaTranslation;
use App\Models\ArticleTranslation;
use Illuminate\Foundation\Http\FormRequest;

class ListArticlesRequest extends FormRequest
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
            // Only articles of these areas (their slugs in this language), separated by
            // commas; all of them when absent.
            'area' => ['bail', 'sometimes', 'string', 'max:500', function (string $attribute, mixed $value, \Closure $fail) {
                $slugs = array_unique(explode(',', (string) $value));
                foreach ($slugs as $slug) {
                    if (preg_match(ArticleTranslation::SLUG_PATTERN, $slug) !== 1) {
                        $fail('Not an area: '.$slug.'.');

                        return;
                    }
                }
                $known = AreaTranslation::query()->where('locale', $this->route('locale'))->whereIn('slug', $slugs)->count();
                if ($known !== count($slugs)) {
                    $fail('Unknown area in this language.');
                }
            }],
        ];
    }

    public function page(): int
    {
        return $this->integer('page', 1);
    }

    public function perPage(): int
    {
        return $this->integer('per_page', self::DEFAULT_PER_PAGE);
    }

    /**
     * The areas asked for (slugs), each once; empty for all of them.
     *
     * @return list<string>
     */
    public function areas(): array
    {
        $value = $this->string('area')->toString();

        return $value === '' ? [] : array_values(array_unique(explode(',', $value)));
    }
}
