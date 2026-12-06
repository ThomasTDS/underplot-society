<?php

return [
    /*
     * Answers a minute from which a burst is a security event (App\Http\Middleware\
     * DetectErrorBursts). 4xx: someone probing for paths that do not exist. 429:
     * someone going past the API's rate limit, over and over.
     */
    'burst_4xx_per_minute' => (int) env('SECURITY_BURST_4XX', 100),

    'burst_429_per_minute' => (int) env('SECURITY_BURST_429', 20),
];
