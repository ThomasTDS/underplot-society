<?php

namespace App\Filament\Resources\Surveys\Tables;

use App\Models\Survey;
use Filament\Actions\EditAction;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;

class SurveysTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->defaultSort('updated_at', 'desc')
            ->columns([
                TextColumn::make('name')
                    ->searchable(),
                IconColumn::make('active')
                    ->label('On the site')
                    ->boolean(),
                TextColumn::make('ends_at')
                    ->label('Ends at')
                    ->dateTime()
                    ->placeholder('—'),
                TextColumn::make('showing')
                    ->label('Showing now')
                    ->state(fn (Survey $record) => Survey::query()->current()->whereKey($record->getKey())->exists() ? 'Yes' : 'No'),
                TextColumn::make('updated_at')
                    ->label('Updated')
                    ->dateTime()
                    ->sortable(),
            ])
            ->recordActions([
                EditAction::make(),
            ]);
    }
}
