<?php

namespace App\Filament\Widgets;

/** The sites visitors came from; "direct" when there was none (typed, bookmark, app). */
class TrafficReferrers extends TrafficSources
{
    protected static ?int $sort = 3;

    protected int|string|array $columnSpan = 'full';

    protected static ?string $heading = 'Traffic sources: sites';

    protected static function kind(): string
    {
        return 'referrer';
    }

    protected static function valueLabel(): string
    {
        return 'Site';
    }
}
