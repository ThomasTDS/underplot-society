#!/bin/sh
# Container entrypoint for the web server. Builds Laravel's and Filament's caches
# (configuration, routes, events, compiled views, panel components and icons) from
# this container's environment, then serves with FrankenPHP (classic mode, behind
# Cloudflare). Building the caches here rather than in the image keeps secrets out
# of the image, and the first visit after a deploy does not pay for compiling views.
set -eu

php artisan optimize --quiet

exec frankenphp run --config /app/docker/Caddyfile --adapter caddyfile
