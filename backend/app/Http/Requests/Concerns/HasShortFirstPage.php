<?php

namespace App\Http\Requests\Concerns;

/**
 * ?first=: how many items the first page holds, when it is to be shorter than the rest
 * (see App\Support\ListPage).
 */
trait HasShortFirstPage
{
    /**
     * @return array<string, list<string>>
     */
    protected function firstPageRules(): array
    {
        return ['first' => ['sometimes', 'integer', 'min:1', 'max:'.self::MAX_PER_PAGE]];
    }

    public function first(): ?int
    {
        return $this->has('first') ? $this->integer('first') : null;
    }
}
