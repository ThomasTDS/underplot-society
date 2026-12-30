<?php

namespace App\Filament\Resources\Walkthroughs\Schemas;

use App\Enums\PublicationStatus;
use App\Filament\Support\InsertImage;
use App\Filament\Support\Translations;
use App\Models\Media;
use App\Models\WalkthroughTranslation;
use App\Support\Markdown;
use Filament\Actions\Action;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TagsInput;
use Filament\Forms\Components\Textarea;
use Filament\Forms\Components\TextInput;
use Filament\Schemas\Components\Section;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class WalkthroughForm
{
    public static function configure(Schema $schema): Schema
    {
        return $schema
            ->columns(1)
            ->components([
                Section::make('Walkthrough')
                    ->schema([
                        TextInput::make('number')
                            ->label('Number')
                            ->integer()
                            ->minValue(1)
                            ->unique(ignoreRecord: true)
                            ->helperText('Shown as Nº 001, counted apart from the articles. Empty: the next number, given when the walkthrough is first published.'),
                        Select::make('cover_media_id')
                            ->label('Cover image')
                            ->helperText('Upload images under Images; every image has alternative text in the three languages.')
                            ->searchable()
                            ->options(fn () => Media::query()
                                ->with('translations')
                                ->latest()
                                ->get()
                                ->mapWithKeys(fn (Media $media) => [$media->id => $media->altText() ?? "Image #{$media->id}"])
                                ->all()),
                    ]),

                Section::make('Game')
                    ->description('Shown at the top of the walkthrough. Only the filled fields appear on the site.')
                    ->columns(2)
                    ->schema([
                        TextInput::make('platform')
                            ->label('Platform')
                            ->required()
                            ->maxLength(120)
                            ->helperText('Also shown on the card, such as PlayStation.'),
                        TextInput::make('developer')
                            ->label('Developer')
                            ->maxLength(120),
                        TextInput::make('publisher')
                            ->label('Publisher')
                            ->maxLength(120),
                        TextInput::make('release_year')
                            ->label('Release year')
                            ->integer()
                            ->minValue(1950)
                            ->maxValue(2100),
                        TextInput::make('franchise')
                            ->label('Franchise')
                            ->maxLength(120),
                        TextInput::make('alternative_names')
                            ->label('Alternative names')
                            ->maxLength(200)
                            ->helperText('Other names the game is known by, such as its Japanese title.'),
                    ]),

                Translations::repeater([
                    Translations::title(),
                    Translations::slug('walkthrough_translations', 150),
                    Textarea::make('summary')
                        ->label('Synopsis')
                        ->required()
                        ->rows(3)
                        ->maxLength(500)
                        ->helperText('The game\'s synopsis, shown on the card.'),
                    TagsInput::make('genres')
                        ->label('Genres')
                        ->helperText('One or two, in this language, such as RPG. Press Enter after each one.')
                        ->required()
                        ->rules(['array', 'max:'.WalkthroughTranslation::MAX_GENRES])
                        ->nestedRecursiveRules(['string', 'max:40'])
                        ->reorderable(),
                    MarkdownEditor::make('body')
                        ->required()
                        ->helperText('Markdown. Each line that starts with "## " is a chapter of the table of contents, and each "### " below it a part of that chapter; there is no limit. For an image, put the cursor where it goes and use "Insert image" above.')
                        ->hintAction(InsertImage::action())
                        ->fileAttachments(false),
                    Select::make('status')
                        ->options([
                            PublicationStatus::Draft->value => 'Draft',
                            PublicationStatus::Published->value => 'Published',
                        ])
                        ->default(PublicationStatus::Draft->value)
                        ->required()
                        ->selectablePlaceholder(false),
                    DateTimePicker::make('published_at')
                        ->label('Publication date')
                        ->seconds(false)
                        ->helperText('Brasília time. Empty: now, when published. A future date schedules it.'),
                    TextInput::make('seo_title')
                        ->label('SEO title')
                        ->maxLength(70)
                        ->helperText('Optional. Defaults to the title.'),
                    Textarea::make('seo_description')
                        ->label('SEO description')
                        ->rows(2)
                        ->maxLength(160)
                        ->helperText('Optional. Defaults to the synopsis.'),
                ])->extraItemActions([
                    Action::make('preview')
                        ->icon(Heroicon::OutlinedEye)
                        ->tooltip('Preview')
                        ->modalHeading(fn (array $arguments, Repeater $component) => 'Preview: '.Translations::label($component->getRawItemState($arguments['item'])['locale'] ?? null))
                        ->modalContent(function (array $arguments, Repeater $component) {
                            $item = $component->getRawItemState($arguments['item']);

                            return view('filament.markdown-preview', [
                                'locale' => (string) ($item['locale'] ?? ''),
                                'title' => (string) ($item['title'] ?? ''),
                                'summary' => (string) ($item['summary'] ?? ''),
                                'body' => Markdown::toHtml((string) ($item['body'] ?? '')),
                            ]);
                        })
                        ->modalSubmitAction(false)
                        ->modalCancelActionLabel('Close'),
                ]),
            ]);
    }
}
