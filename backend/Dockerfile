FROM composer:2.11.2 AS composer

# FrankenPHP (Caddy-based) as the production application server, pinned by digest.
# It replaces the PHP built-in development server (`php artisan serve`), which the
# PHP manual says must not be used on a public network. Classic mode (no Octane
# worker) keeps each request in a fresh PHP context, so Filament/Livewire hold no
# state between requests. The tag is dunglas/frankenphp:1.14.1-php8.4-alpine.
FROM dunglas/frankenphp:1.14.1-php8.4-alpine@sha256:17810f101de4580194aefcf6489540b9328db56345c8f0b4508a90b6187d0567

# Alpine's security fixes, which reach its repository before the official image is
# rebuilt with them (checked by e2e/scripts/trivy.mjs).
RUN apk upgrade --no-cache

# PostgreSQL driver, intl and zip for the admin panel (Filament), and GD with JPEG
# and WebP to check and convert uploaded images. install-php-extensions (bundled in
# the FrankenPHP image) pulls the build dependencies, compiles, and removes them.
RUN install-php-extensions pdo_pgsql intl zip gd

# FrankenPHP ships with the cap_net_bind_service file capability so it can bind
# ports below 1024 as a non-root user. This server binds :8000, and the containers
# run with no-new-privileges and every capability dropped, which makes the kernel
# refuse to exec a binary that carries file capabilities ("Operation not permitted").
# Strip the capability; it is not needed above port 1024.
RUN apk add --no-cache --virtual .cap libcap \
    && setcap -r /usr/local/bin/frankenphp \
    && apk del .cap

# Uploads: images are at most 5 MB (App\Media\MediaLibrary); a little headroom here.
RUN mv "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini" \
    && printf 'expose_php = Off\nupload_max_filesize = 6M\npost_max_size = 8M\n' > "$PHP_INI_DIR/conf.d/zz-hardening.ini"

# FrankenPHP runs as the non-root www-data user (below). Give it writable data and
# config directories, which Caddy needs even with the admin API and auto-HTTPS off.
ENV XDG_DATA_HOME=/data XDG_CONFIG_HOME=/config
RUN mkdir -p /data /config && chown -R www-data:www-data /data /config

COPY --from=composer /usr/bin/composer /usr/bin/composer

WORKDIR /app

# Dependencies first, so they are cached while only the code changes.
COPY composer.json composer.lock ./
RUN composer install --no-dev --no-interaction --no-progress --no-scripts --no-autoloader --prefer-dist

COPY . .
RUN composer dump-autoload --no-dev --optimize --classmap-authoritative \
    && php artisan filament:assets \
    && rm /usr/bin/composer \
    && mkdir -p storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs bootstrap/cache \
        storage/app/public/media \
    && php artisan storage:link \
    && chown -R www-data:www-data storage bootstrap/cache

USER www-data

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr

EXPOSE 8000

# Every 30 seconds once up: the production VM has only a sliver of guaranteed CPU,
# and a check every few seconds spends it. While starting, every 2 seconds.
HEALTHCHECK --interval=30s --timeout=6s --start-period=30s --start-interval=2s --retries=3 \
    CMD php -r 'exit(@file_get_contents("http://127.0.0.1:8000/api/health") === false ? 1 : 0);'

CMD ["sh", "docker/start.sh"]
