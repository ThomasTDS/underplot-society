<?php

namespace App\Filament\Widgets;

/** The visitors' countries, as Cloudflare saw them (two-letter codes). */
class TrafficCountries extends TrafficSources
{
    protected static ?int $sort = 5;

    protected static ?string $heading = 'Traffic sources: countries';

    protected static function kind(): string
    {
        return 'country';
    }

    protected static function valueLabel(): string
    {
        return 'Country';
    }
}
