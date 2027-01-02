<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

/**
 * The lists' text search: every word of the search in one of the columns, in any case
 * ("zelda mask" finds "The Legend of Zelda: Majora's Mask"). LIKE, not full-text search:
 * the lists hold a few hundred texts at most.
 */
final class TextSearch
{
    /**
     * @template TModel of \Illuminate\Database\Eloquent\Model
     *
     * @param  Builder<TModel>  $query
     * @param  list<literal-string>  $columns  column names, never what a visitor typed
     * @return Builder<TModel>
     */
    public static function apply(Builder $query, string $term, array $columns): Builder
    {
        $words = preg_split('/\s+/u', trim($term), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        foreach (array_slice($words, 0, 8) as $word) {
            // % and _ are the search's own letters, not LIKE's wildcards.
            $like = '%'.addcslashes($word, '\\%_').'%';
            $query->where(function (Builder $q) use ($columns, $like) {
                foreach ($columns as $column) {
                    // The escape character said, as SQLite has none of its own; lower() on
                    // both sides for any case, the same in PostgreSQL and SQLite.
                    $q->orWhereRaw('lower('.$column.") like lower(?) escape '\\'", [$like]);
                }
            });
        }

        return $query;
    }
}
