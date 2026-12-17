<?php

/*
 * Only what differs from Livewire's defaults (vendor/livewire/livewire/config/
 * livewire.php); every other key keeps its default.
 */

return [

    /*
     * A walkthrough's form carries its three texts on every update, which can pass
     * Livewire's default 1 MB. 5 MB, the same as the front server's limit for these
     * requests (docker/Caddyfile). The other limits are Livewire's defaults.
     */
    'payload' => [
        'max_size' => 5 * 1024 * 1024,
        'max_nesting_depth' => 10,
        'max_calls' => 50,
        'max_components' => 200,
    ],

];
