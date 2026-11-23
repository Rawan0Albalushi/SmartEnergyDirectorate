FROM php:8.3-cli-bookworm

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=node:22-bookworm-slim /usr/local/lib/node_modules /usr/local/lib/node_modules

RUN ln -sf ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
    && ln -sf ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx \
    && apt-get update \
    && apt-get install -y --no-install-recommends \
        git \
        unzip \
        libpq-dev \
        libzip-dev \
    && docker-php-ext-install pdo_pgsql zip opcache \
    && printf "opcache.enable_cli=1\nopcache.validate_timestamps=0\nupload_max_filesize=20M\npost_max_size=20M\n" \
        > /usr/local/etc/php/conf.d/production.ini \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

ENV COMPOSER_ALLOW_SUPERUSER=1 \
    PHP_CLI_SERVER_WORKERS=4

COPY . .

RUN sed -i 's/\r$//' railway/start.sh \
    && cp .env.example .env \
    && composer install --no-dev --optimize-autoloader --no-interaction --no-scripts \
    && php artisan key:generate --force \
    && php artisan package:discover --ansi \
    && mkdir -p storage/framework/views storage/framework/cache/data storage/framework/sessions storage/logs bootstrap/cache database \
    && touch database/database.sqlite \
    && npm ci \
    && env -u DB_URL DB_CONNECTION=sqlite DB_DATABASE=/app/database/database.sqlite php artisan migrate --force \
    && env -u DB_URL DB_CONNECTION=sqlite DB_DATABASE=/app/database/database.sqlite php artisan wayfinder:generate --with-form \
    && env -u DB_URL DB_CONNECTION=sqlite DB_DATABASE=/app/database/database.sqlite npm run build \
    && rm -f .env database/database.sqlite

CMD ["sh", "railway/start.sh"]
