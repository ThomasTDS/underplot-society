<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\RecordPageViewRequest;
use App\Models\PageView;
use App\Models\TrafficSource;
use Dedoc\Scramble\Attributes\ExcludeRouteFromDocs;
use Illuminate\Http\Response;

/**
 * Counts a page view, sent by the site's own server after it serves a page (see the
 * frontend's src/lib/page-views.ts), and for an arrival from outside the site, its
 * source. Not part of the public API: it needs the secret the site and the API share
 * and refuses anything that came through Cloudflare (RecordPageViewRequest), so it
 * is reachable only from the site's server, on the internal network.
 *
 * Anything else gets a 404, as if the route did not exist. It is left out of the
 * OpenAPI document (ExcludeRouteFromDocs is read only by Scramble, a development
 * dependency; PHP does not load attribute classes unless something reads them).
 */
class PageViewController extends Controller
{
    #[ExcludeRouteFromDocs]
    public function store(RecordPageViewRequest $request): Response
    {
        PageView::record($request->string('path')->value());

        if ($request->has('arrival')) {
            TrafficSource::recordArrival(
                $request->input('arrival.referrer'),
                $request->input('arrival.utm'),
                $request->input('arrival.country'),
            );
        }

        return response()->noContent();
    }
}
