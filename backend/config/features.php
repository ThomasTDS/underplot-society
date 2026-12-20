<?php

return [
    /*
     * Reviews are built on staging first: off, the API answers 404 for them and the
     * panel hides them. The site reads its own switch with the same name.
     */
    'reviews' => (bool) env('REVIEWS_ENABLED', false),
];
