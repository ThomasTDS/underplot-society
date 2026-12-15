<?php

namespace App\Filament\Resources\Walkthroughs\Pages;

use App\Filament\Resources\Walkthroughs\WalkthroughResource;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;

class EditWalkthrough extends EditRecord
{
    protected static string $resource = WalkthroughResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make(),
        ];
    }
}
