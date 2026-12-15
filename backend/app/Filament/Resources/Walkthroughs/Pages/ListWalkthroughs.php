<?php

namespace App\Filament\Resources\Walkthroughs\Pages;

use App\Filament\Resources\Walkthroughs\WalkthroughResource;
use Filament\Actions\CreateAction;
use Filament\Resources\Pages\ListRecords;

class ListWalkthroughs extends ListRecords
{
    protected static string $resource = WalkthroughResource::class;

    protected function getHeaderActions(): array
    {
        return [
            CreateAction::make(),
        ];
    }
}
