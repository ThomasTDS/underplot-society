<?php

namespace App\Filament\Resources\Surveys\Schemas;

use App\Filament\Support\Translations;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;

class SurveyForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make('Survey')
                    ->description('While a survey is on, the yellow button at the bottom of every page shows it, with a "!" until the reader opens it. With none on, the button is not there. If several are on, the most recently saved one shows.')
                    ->columns(2)
                    ->schema([
                        TextInput::make('name')
                            ->label('Name')
                            ->required()
                            ->maxLength(120)
                            ->helperText('For the panel only.'),
                        Toggle::make('active')
                            ->label('On the site')
                            ->default(false)
                            ->inline(false),
                        DateTimePicker::make('ends_at')
                            ->label('Ends at')
                            ->seconds(false)
                            ->helperText('Optional. Brasília time. The button disappears at this moment (within a few minutes).'),
                    ]),

                Translations::repeater([
                    TextInput::make('title')
                        ->label('Title')
                        ->required()
                        ->maxLength(80),
                    Textarea::make('text')
                        ->label('Text')
                        ->required()
                        ->rows(3)
                        ->maxLength(300)
                        ->helperText('What the survey is about, and how long it takes.'),
                    TextInput::make('url')
                        ->label('Form address')
                        ->required()
                        ->url()
                        ->startsWith(['https://'])
                        ->maxLength(500)
                        ->helperText('The form in this language, on Google Forms, Tally or another service. Starts with https://.'),
                ]),
            ]);
    }
}
