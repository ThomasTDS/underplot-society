<?php

namespace App\Filament\Widgets;

/** The utm_source of the links visitors followed; "other" for one not in the list. */
class TrafficCampaigns extends TrafficSources
{
    protected static ?int $sort = 4;

    protected static ?string $heading = 'Traffic sources: campaigns (utm_source)';

    protected static function kind(): string
    {
        return 'utm';
    }

    protected static function valueLabel(): string
    {
        return 'Campaign';
    }
}
