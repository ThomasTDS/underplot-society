<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * While reviews are only on staging (features.reviews off), their API answers 404,
 * as if it did not exist.
 */
class EnsureReviewsEnabled
{
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless(config('features.reviews'), 404);

        return $next($request);
    }
}
