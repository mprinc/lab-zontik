# =============================================================================
# Dockerfile — PHP-FPM container for the Laravel backend
# =============================================================================
# This builds a PHP 8.3-FPM image with all extensions needed by Laravel.
#
# PHP-FPM (FastCGI Process Manager) is a PHP processor that nginx forwards
# requests to. It's the production-standard way to run PHP (vs. the built-in
# `php artisan serve` which is for development only).
#
# Multi-stage build:
#   Stage 1: Install Composer dependencies
#   Stage 2: Build the final image with PHP extensions + vendor/ directory
# =============================================================================

# ---------------------------------------------------------------------------
# Stage 1: Install PHP dependencies with Composer
# ---------------------------------------------------------------------------
FROM composer:2 AS composer-deps

WORKDIR /app

# Copy only the dependency files first.
# Docker caches this layer — if composer.json hasn't changed,
# it skips the install step on subsequent builds.
COPY backend/composer.json backend/composer.lock ./

# Install dependencies without dev packages (no PHPUnit, etc. in production)
# --no-interaction: don't prompt for input
# --no-scripts: don't run post-install scripts (they need the full app)
# --no-autoloader: we'll generate the autoloader later with the full codebase
RUN composer install --no-dev --no-interaction --no-scripts --no-autoloader

# ---------------------------------------------------------------------------
# Stage 2: Build the final PHP-FPM image
# ---------------------------------------------------------------------------
FROM php:8.3-fpm

# Install system dependencies required by PHP extensions
RUN apt-get update && apt-get install -y \
    # Required by gd extension (image processing)
    libpng-dev \
    libjpeg-dev \
    libfreetype6-dev \
    # Required by zip extension (Composer)
    libzip-dev \
    # Required by intl extension (internationalization)
    libicu-dev \
    # Useful CLI tools
    unzip \
    git \
    curl \
    && rm -rf /var/lib/apt/lists/*

# Install PHP extensions required by Laravel
RUN docker-php-ext-configure gd --with-freetype --with-jpeg \
    && docker-php-ext-install \
    # pdo_mysql: MySQL database driver (required for DB_CONNECTION=mysql)
    pdo_mysql \
    # mbstring: Multi-byte string functions (UTF-8 support)
    mbstring \
    # exif: Image metadata reading
    exif \
    # pcntl: Process control (used by queue workers)
    pcntl \
    # bcmath: Arbitrary precision math (used by some packages)
    bcmath \
    # gd: Image processing (used by some packages)
    gd \
    # zip: ZIP archive support (Composer)
    zip \
    # intl: Internationalization (locale-aware formatting)
    intl \
    # opcache: Bytecode caching (performance in production)
    opcache

# Install Composer globally
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

# Set working directory
WORKDIR /var/www/html

# Copy vendor/ from the composer-deps stage
COPY --from=composer-deps /app/vendor ./vendor

# Copy the full application code
COPY backend/ .

# Generate the optimized autoloader with the full codebase
RUN composer dump-autoload --optimize --no-dev

# Set file permissions for Laravel's storage and cache directories
# Laravel needs to write to storage/ (logs, cache) and bootstrap/cache/
RUN chown -R www-data:www-data storage bootstrap/cache \
    && chmod -R 775 storage bootstrap/cache

# Expose PHP-FPM's default port
EXPOSE 9000

# Start PHP-FPM
CMD ["php-fpm"]
