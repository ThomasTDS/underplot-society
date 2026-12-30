<?php

namespace App\Filament\Resources\Media\Schemas;

use App\Enums\Locale;
use App\Media\MediaLibrary;
use App\Models\Media;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Infolists\Components\ImageEntry;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;

/**
 * Only collects the input. MediaLibrary checks the file and the texts again and
 * stores them; the checks here only give quicker feedback.
 */
class MediaForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make('Image')
                    ->schema([
                        ImageEntry::make('preview')
                            ->hiddenLabel()
                            ->state(fn (?Media $record) => $record?->url())
                            ->imageHeight(240)
                            ->visibleOn('edit'),
                        FileUpload::make('file')
                            ->label(fn (string $operation) => $operation === 'create' ? 'Image file' : 'Replace the file')
                            ->helperText(fn (string $operation) => $operation === 'create'
                                ? 'JPEG, PNG or WebP, up to 5 MB. It is converted to WebP, at most 2400 pixels wide, without metadata (camera, location).'
                                : 'Optional. Another file in this image\'s place: covers stay linked, and every article, walkthrough and review that shows it moves to the new file. JPEG, PNG or WebP, up to 5 MB.')
                            ->acceptedFileTypes(array_keys(MediaLibrary::ACCEPTED))
                            ->maxSize(MediaLibrary::MAX_BYTES / 1024)
                            ->storeFiles(false)
                            ->required(fn (string $operation) => $operation === 'create'),
                    ]),
                Section::make('Credit')
                    ->schema([
                        TextInput::make('credit')
                            ->hiddenLabel()
                            ->maxLength(200)
                            ->helperText('Optional. Who made or owns the image, such as Art: Nintendo. The same in every language; shown under a review\'s cover.'),
                    ]),
                Section::make('Alternative text')
                    ->description('Describes the image for people who cannot see it. Required in every language.')
                    ->columns(['default' => 1, 'xl' => count(Locale::cases())])
                    ->schema(array_map(
                        fn (Locale $locale) => Textarea::make("alt.{$locale->value}")
                            ->label($locale->label())
                            ->required()
                            ->rows(3)
                            ->maxLength(MediaLibrary::MAX_ALT_LENGTH),
                        Locale::cases(),
                    )),
            ]);
    }
}
