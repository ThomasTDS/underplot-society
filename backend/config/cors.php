<?php

/*
 * Cross-origin requests (CORS). The public content API is open data: any site may
 * read it from a browser, with GET or HEAD, and never with the reader's cookies.
 * Nothing else answers cross-origin requests: not the internal endpoints, not the
 * admin panel. Without this file the framework's default allows every method on
 * every /api path, which a preflight then advertises.
 */
return [

    'paths' => ['api/v1/*', 'api/health'],

    'allowed_methods' => ['GET', 'HEAD'],

    'allowed_origins' => ['*'],

    'allowed_origins_patterns' => [],

    // Revalidating with the ETag the API sent.
    'allowed_headers' => ['If-None-Match'],

    'exposed_headers' => ['ETag'],

    'max_age' => 86400,

    'supports_credentials' => false,

];
