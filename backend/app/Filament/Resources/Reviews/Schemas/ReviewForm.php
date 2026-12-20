<?php

namespace App\Filament\Resources\Reviews\Schemas;

use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Filament\Support\Translations;
use App\Models\Media;
use App\Models\ReviewTranslation;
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
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;

class ReviewForm
{
    public static function configure(Schema $schema): Schema
    {
        // The category picks which details apply; the others are hidden and not saved.
        $is = fn (ReviewCategory ...$categories) => fn (Get $get) => in_array(
            ReviewCategory::tryFrom((string) ($get('category') instanceof ReviewCategory ? $get('category')->value : $get('category'))),
            $categories,
            true,
        );

        return $schema
            ->columns(1)
            ->components([
                Section::make('Review')
                    ->schema([
                        Select::make('category')
                            ->label('Category')
                            ->options(collect(ReviewCategory::cases())->mapWithKeys(fn (ReviewCategory $c) => [$c->value => $c->label()])->all())
                            ->required()
                            ->live()
                            ->helperText('The section of the site the review appears in.'),
                        TextInput::make('number')
                            ->label('Number')
                            ->integer()
                            ->minValue(1)
                            ->unique(ignoreRecord: true)
                            ->helperText('Shown as Nº 001, counted apart from articles and walkthroughs. Empty: the next number, given when the review is first published.'),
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

                Section::make('Details')
                    ->description('Shown at the top of the review. Only the filled fields appear on the site.')
                    ->columns(2)
                    ->visible(fn (Get $get) => filled($get('category')))
                    ->schema([
                        TextInput::make('platform')
                            ->label('Platform')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Games))
                            ->helperText('Also shown on the card, such as PlayStation 5.'),
                        TextInput::make('developer')
                            ->label('Developer')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Games)),
                        TextInput::make('card_game')
                            ->label('Card game')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Cardgame))
                            ->helperText('Also shown on the card, such as Magic: The Gathering.'),
                        TextInput::make('card_set')
                            ->label('Set')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Cardgame)),
                        TextInput::make('rpg_system')
                            ->label('System')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Rpg))
                            ->helperText('Also shown on the card, such as D&D 5e.'),
                        TextInput::make('publisher')
                            ->label('Publisher')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Games, ReviewCategory::Rpg)),
                        TextInput::make('release_year')
                            ->label('Release year')
                            ->integer()
                            ->minValue(1950)
                            ->maxValue(2100)
                            ->visible($is(ReviewCategory::Games, ReviewCategory::Rpg)),
                    ]),

                Translations::repeater([
                    Translations::title(),
                    Translations::slug('review_translations', 150),
                    Textarea::make('summary')
                        ->label('Summary')
                        ->required()
                        ->rows(3)
                        ->maxLength(500)
                        ->helperText('Shown on the card.'),
                    TagsInput::make('genres')
                        ->label('Genres')
                        ->helperText('Games only. One or two, in this language, such as RPG. Press Enter after each one.')
                        ->rules(['array', 'max:'.ReviewTranslation::MAX_GENRES])
                        ->nestedRecursiveRules(['string', 'max:40'])
                        ->reorderable(),
                    MarkdownEditor::make('body')
                        ->required()
                        ->helperText('Markdown. For an image, copy its address under Images and write ![alternative text](address).')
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
                        ->helperText('Optional. Defaults to the summary.'),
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
