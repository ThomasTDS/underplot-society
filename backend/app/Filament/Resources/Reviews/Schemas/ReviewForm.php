<?php

namespace App\Filament\Resources\Reviews\Schemas;

use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Filament\Support\InsertImage;
use App\Filament\Support\Translations;
use App\Models\Media;
use App\Models\Review;
use App\Support\Markdown;
use Filament\Actions\Action;
use Filament\Forms\Components\DateTimePicker;
use Filament\Forms\Components\MarkdownEditor;
use Filament\Forms\Components\Repeater;
use Filament\Forms\Components\Select;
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
        // The kind picks which entries apply; the others are hidden and not saved.
        $kind = fn (mixed $value) => $value instanceof ReviewCategory ? $value : ReviewCategory::tryFrom((string) $value);
        $is = fn (ReviewCategory ...$categories) => fn (Get $get) => in_array($kind($get('category')), $categories, true);
        // Inside a translation, the kind is two levels up (translations.{item}).
        $isInItem = fn (ReviewCategory ...$categories) => fn (Get $get) => in_array($kind($get('../../category')), $categories, true);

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
                            ->helperText('Its filter on the reviews page.'),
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

                Section::make('Fact sheet')
                    ->description('Proper names, the same in every language. Only the game is required; empty entries do not appear on the site.')
                    ->columns(2)
                    ->visible(fn (Get $get) => filled($get('category')))
                    ->schema([
                        TextInput::make('game')
                            ->label('Game')
                            ->required()
                            ->maxLength(120)
                            ->helperText('The game\'s name, or the brand of the card game or RPG.'),
                        TextInput::make('platform')
                            ->label('Platform')
                            ->maxLength(120)
                            ->visible($is(ReviewCategory::Videogames)),
                        TextInput::make('release')
                            ->label('Release')
                            ->maxLength(10)
                            ->rules([fn () => function (string $attribute, mixed $value, \Closure $fail) {
                                if (filled($value) && ! Review::isRelease((string) $value)) {
                                    $fail('A year (1998) or a full date (1994-03-12).');
                                }
                            }])
                            ->helperText('Only the year (1998) or the full date (1994-03-12). Shown as entered, in each language\'s format.'),
                        TextInput::make('developer')
                            ->label('Developer')
                            ->maxLength(120),
                        TextInput::make('publisher')
                            ->label(fn (Get $get) => $is(ReviewCategory::Videogames)($get) ? 'Publisher' : 'Publishing house')
                            ->maxLength(120),
                    ]),

                Translations::repeater([
                    Translations::title(),
                    Translations::slug('review_translations', 150),
                    Textarea::make('summary')
                        ->label('Summary')
                        ->required()
                        ->rows(3)
                        ->maxLength(500)
                        ->helperText('For search results and the "coming soon" card. Does not give the verdict away.'),
                    TextInput::make('verdict')
                        ->label('Verdict')
                        ->required()
                        ->maxLength(250)
                        ->helperText('One sentence, written at the end of the review. On the card and at the end of the page.'),
                    TextInput::make('genre')
                        ->label('Genre')
                        ->maxLength(80)
                        ->visible($isInItem(ReviewCategory::Videogames)),
                    TextInput::make('product')
                        ->label('Product')
                        ->maxLength(120)
                        ->visible($isInItem(ReviewCategory::CardGames, ReviewCategory::TabletopRpg))
                        ->helperText('The item reviewed: core set, starter deck, core rulebook, supplement.'),
                    TextInput::make('format')
                        ->label('Format')
                        ->maxLength(120)
                        ->visible($isInItem(ReviewCategory::CardGames)),
                    MarkdownEditor::make('body')
                        ->required()
                        ->helperText('Markdown. For an image, put the cursor where it goes and use "Insert image" above.')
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
