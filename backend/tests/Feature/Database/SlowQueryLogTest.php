<?php

namespace Tests\Feature\Database;

use App\Providers\AppServiceProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Tests\TestCase;

class SlowQueryLogTest extends TestCase
{
    use RefreshDatabase;

    public function test_a_query_over_the_limit_is_logged_with_its_sql_and_without_its_bindings(): void
    {
        $log = Log::spy();
        config(['database.slow_query_ms' => 1]);
        (new AppServiceProvider($this->app))->boot();

        // Long enough on any machine: a recursive count to a million.
        DB::select('WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < ?) SELECT count(*) FROM n', [1_000_000]);

        $log->shouldHaveReceived('warning')->withArgs(function (string $message, array $context) {
            return $message === 'Slow database query'
                && str_contains($context['sql'], 'WITH RECURSIVE')
                && ! str_contains(json_encode($context) ?: '', '1000000')
                && $context['ms'] >= 1;
        });
    }

    public function test_quick_queries_are_not_logged(): void
    {
        $log = Log::spy();
        config(['database.slow_query_ms' => 60_000]);
        (new AppServiceProvider($this->app))->boot();

        DB::select('SELECT 1');

        $log->shouldNotHaveReceived('warning');
    }
}
