<?php

namespace App\Models;

use App\Analytics\Source;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/**
 * Daily total of arrivals per source: one row per day, kind (referrer, utm, country)
 * and value. Holds no personal data and never crosses kinds or pages.
 *
 * @property string $day
 * @property string $kind
 * @property string $value
 * @property int $count
 */
class TrafficSource extends Model
{
    public $timestamps = false;

    public const KINDS = ['referrer', 'utm', 'country'];

    protected function casts(): array
    {
        return ['day' => 'date:Y-m-d', 'count' => 'integer'];
    }

    /**
     * Counts one arrival from outside the site, from what the browser sent: the
     * referring address, the link's utm_source and Cloudflare's country. Normalized
     * here, whatever the site already did; nothing is stored as sent. A visit from
     * the site itself is not an arrival and counts nothing. One statement, atomic.
     */
    public static function recordArrival(?string $referrer, ?string $utm, ?string $country): void
    {
        $host = Source::referrer($referrer, config('analytics.own_domains'));
        if ($host === null) {
            return;
        }

        $values = array_filter([
            'referrer' => $host,
            'utm' => Source::utm($utm, config('analytics.utm_sources')),
            'country' => Source::country($country),
        ], fn (?string $value) => $value !== null);

        $day = now('America/Sao_Paulo')->toDateString();
        $rows = [];
        foreach ($values as $kind => $value) {
            $rows[] = ['day' => $day, 'kind' => $kind, 'value' => $value, 'count' => 1];
        }
        DB::table('traffic_sources')->upsert(
            $rows,
            ['day', 'kind', 'value'],
            ['count' => DB::raw('traffic_sources.count + 1')],
        );
    }

    /**
     * The most common values of one kind over the last 30 days, most first, with
     * their totals today and over the last 7 and 30 days (Brazil's calendar).
     *
     * @return list<array{value: string, today: int, week: int, month: int}>
     */
    public static function top(string $kind, int $limit = 10): array
    {
        $today = now('America/Sao_Paulo')->startOfDay();

        return array_values(self::query()
            ->where('kind', $kind)
            ->where('day', '>=', $today->copy()->subDays(29)->toDateString())
            ->selectRaw(
                'value, sum(case when day >= ? then count else 0 end) as today, sum(case when day >= ? then count else 0 end) as week, sum(count) as month',
                [$today->toDateString(), $today->copy()->subDays(6)->toDateString()],
            )
            ->groupBy('value')
            ->orderByDesc('month')
            ->orderBy('value')
            ->limit($limit)
            ->get()
            ->map(fn (self $row) => [
                'value' => $row->value,
                'today' => (int) $row->getAttribute('today'),
                'week' => (int) $row->getAttribute('week'),
                'month' => (int) $row->getAttribute('month'),
            ])
            ->all());
    }
}
