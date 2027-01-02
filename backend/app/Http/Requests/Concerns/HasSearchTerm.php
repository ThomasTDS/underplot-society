<?php

namespace App\Http\Requests\Concerns;

/**
 * The "q" of a list: words to look for in its texts (see App\Support\TextSearch).
 */
trait HasSearchTerm
{
    /**
     * @return array<string, mixed>
     */
    protected function searchRules(): array
    {
        return [
            // Words to look for in the title, summary and text, in any case; every word must be found.
            'q' => ['sometimes', 'string', 'min:2', 'max:100'],
        ];
    }

    /** The words asked for, or null for none. */
    public function search(): ?string
    {
        $value = trim($this->string('q')->toString());

        return $value === '' ? null : $value;
    }
}
