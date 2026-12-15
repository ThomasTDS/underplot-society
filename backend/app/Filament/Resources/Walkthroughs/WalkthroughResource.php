<?php

namespace App\Filament\Resources\Walkthroughs;

use App\Filament\Resources\Walkthroughs\Pages\CreateWalkthrough;
use App\Filament\Resources\Walkthroughs\Pages\EditWalkthrough;
use App\Filament\Resources\Walkthroughs\Pages\ListWalkthroughs;
use App\Filament\Resources\Walkthroughs\Schemas\WalkthroughForm;
use App\Filament\Resources\Walkthroughs\Tables\WalkthroughsTable;
use App\Models\Walkthrough;
use BackedEnum;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Table;

class WalkthroughResource extends Resource
{
    protected static ?string $model = Walkthrough::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedMap;

    public static function form(Schema $schema): Schema
    {
        return WalkthroughForm::configure($schema);
    }

    public static function table(Table $table): Table
    {
        return WalkthroughsTable::configure($table);
    }

    public static function getRelations(): array
    {
        return [
            //
        ];
    }

    public static function getPages(): array
    {
        return [
            'index' => ListWalkthroughs::route('/'),
            'create' => CreateWalkthrough::route('/create'),
            'edit' => EditWalkthrough::route('/{record}/edit'),
        ];
    }
}
