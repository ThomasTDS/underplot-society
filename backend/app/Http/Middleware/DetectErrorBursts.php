<?php

namespace App\Http\Middleware;

use App\Support\SecurityLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/**
 * Counts the backend's 4xx and 429 answers per minute, and writes one security event
 * when a minute's count reaches its threshold (config/security.php): someone probing
 * for paths, or hammering the API past its rate limit. One event per minute at most,
 * however long the burst lasts. Only refusals are counted: a successful request
 * costs nothing more.
 */
class DetectErrorBursts
{
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $status = $response->getStatusCode();

        if ($status === 429) {
            $this->count(SecurityLog::BURST_429, config()->integer('security.burst_429_per_minute'));
        } elseif ($status >= 400 && $status < 500) {
            $this->count(SecurityLog::BURST_4XX, config()->integer('security.burst_4xx_per_minute'));
        }

        return $response;
    }

    private function count(string $event, int $threshold): void
    {
        $key = 'security-burst:'.$event.':'.now()->format('YmdHi');
        Cache::add($key, 0, 120);

        if (Cache::increment($key) === $threshold) {
            SecurityLog::event($event, ['per_minute' => $threshold]);
        }
    }
}
