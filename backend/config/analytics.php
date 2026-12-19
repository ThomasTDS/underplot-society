<?php

return [
    /*
     * The campaign sources counted by name (utm_source in a link). Any other value is
     * counted as "other", so the list cannot grow from outside. "twitter" counts as "x".
     */
    'utm_sources' => ['linkedin', 'instagram', 'youtube', 'tiktok', 'substack', 'x', 'bluesky', 'reddit', 'whatsapp', 'discord', 'facebook'],

    /*
     * The site's own domains. A visit coming from one of them, or from a subdomain, is
     * not an arrival from outside and has no source.
     */
    'own_domains' => array_values(array_filter(array_map(
        'trim',
        explode(',', (string) env('ANALYTICS_OWN_DOMAINS', 'underplotsociety.com.br')),
    ))),
];
