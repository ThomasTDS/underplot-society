<?php

namespace App\Filament\Widgets;

use App\Models\TrafficSource;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Filament\Widgets\TableWidget;

/**
 * Where visits come from (arrivals from outside the site), one kind of source per
 * table: the most common over the last 30 days, with their totals today and over 7
 * and 30 days. Values are shown as text, never as HTML.
 */
abstract class TrafficSources extends TableWidget
{
    abstract protected static function kind(): string;

    abstract protected static function valueLabel(): string;

    public function table(Table $table): Table
    {
        return $table
            ->records(fn (): array => self::rows(static::kind()))
            ->columns([
                TextColumn::make('value')->label(static::valueLabel()),
                TextColumn::make('today')->label('Today')->numeric()->alignEnd(),
                TextColumn::make('week')->label('Last 7 days')->numeric()->alignEnd(),
                TextColumn::make('month')->label('Last 30 days')->numeric()->alignEnd(),
            ])
            ->paginated(false)
            ->emptyStateHeading('No visits from outside the site yet');
    }

    /** @return array<string, array{value: string, today: int, week: int, month: int}> */
    public static function rows(string $kind): array
    {
        $rows = [];
        foreach (TrafficSource::top($kind) as $row) {
            $rows[$row['value']] = $row;
        }

        return $rows;
    }
}
