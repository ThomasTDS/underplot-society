<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

/**
 * One page of a list. The first page may be shorter than the rest (?first=11), so that
 * a card placed before the list (the next one coming) still makes an even grid: 11 and
 * the card, then 12 on every page after.
 *
 * @template TModel of Model
 */
final class ListPage
{
    /**
     * @param  Collection<int, TModel>  $items
     */
    private function __construct(
        public readonly Collection $items,
        public readonly int $currentPage,
        public readonly int $lastPage,
        public readonly int $perPage,
        public readonly int $total,
    ) {}

    /**
     * @template TItem of Model
     *
     * @param  Builder<TItem>  $query  ordered
     * @return self<TItem>
     */
    public static function of(Builder $query, int $page, int $perPage, ?int $first = null): self
    {
        if ($first === null) {
            $paginator = $query->paginate(perPage: $perPage, page: $page);

            return new self($paginator->getCollection(), $paginator->currentPage(), $paginator->lastPage(), $paginator->perPage(), $paginator->total());
        }

        // From the paginator, as above, so the total has one type in the API's document.
        $total = $query->clone()->paginate(perPage: 1, columns: ['id'])->total();
        $items = $page === 1
            ? $query->take($first)->get()
            : $query->skip($first + ($page - 2) * $perPage)->take($perPage)->get();
        $lastPage = $total <= $first ? 1 : 1 + (int) ceil(($total - $first) / $perPage);

        return new self($items, $page, $lastPage, $perPage, $total);
    }
}
