<?php

namespace App\Filament\Resources\Reviews\Tables;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use App\Models\Review;
use App\Models\ReviewTranslation;
use DomainException;
use Filament\Actions\Action;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DateTimePicker;
use Filament\Notifications\Notification;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;

class ReviewsTable
{
    public static function configure(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['translations']))
            ->defaultSort('updated_at', 'desc')
            ->columns([
                TextColumn::make('number')
                    ->label('Nº')
                    ->placeholder('—')
                    ->sortable(),
                TextColumn::make('title')
                    ->label('Title (English)')
                    ->state(fn (Review $record) => self::english($record)->title ?? '—')
                    ->searchable(query: fn (Builder $query, string $search) => $query->whereHas(
                        'translations',
                        fn (Builder $q) => $q->where('title', 'like', "%{$search}%"),
                    )),
                TextColumn::make('category')
                    ->formatStateUsing(fn (ReviewCategory $state) => $state->label()),
                TextColumn::make('status')
                    ->label('Status per language')
                    ->state(fn (Review $record) => self::statusSummary($record)),
                TextColumn::make('updated_at')
                    ->label('Updated')
                    ->dateTime()
                    ->sortable(),
            ])
            ->recordActions([
                EditAction::make(),
                Action::make('publish')
                    ->label('Publish')
                    ->icon(Heroicon::OutlinedGlobeAlt)
                    ->color('success')
                    ->schema([
                        DateTimePicker::make('at')
                            ->label('Publication date')
                            ->seconds(false)
                            ->helperText('Brasília time. Empty: now. A future date schedules the three languages.'),
                    ])
                    ->action(function (Review $record, array $data) {
                        $at = isset($data['at']) ? Carbon::parse($data['at']) : null;

                        try {
                            $record->publish($at);
                        } catch (DomainException $e) {
                            Notification::make()->danger()->title('Not published')->body($e->getMessage())->send();

                            return;
                        }

                        Notification::make()->success()->title($at?->isFuture() ? 'Scheduled' : 'Published')->send();
                    }),
                Action::make('unpublish')
                    ->label('Unpublish')
                    ->icon(Heroicon::OutlinedEyeSlash)
                    ->color('danger')
                    ->requiresConfirmation()
                    ->modalDescription('The review leaves the site in all three languages and goes back to draft.')
                    ->action(function (Review $record) {
                        $record->unpublish();
                        Notification::make()->success()->title('Unpublished')->send();
                    }),
            ]);
    }

    private static function english(Review $review): ?ReviewTranslation
    {
        return $review->translations->first(fn (ReviewTranslation $t) => $t->locale === Locale::En);
    }

    /**
     * For example "EN published · PT-BR scheduled · ES draft".
     */
    private static function statusSummary(Review $review): string
    {
        return $review->translations
            ->sortBy(fn (ReviewTranslation $t) => array_search($t->locale, Locale::cases(), true))
            ->map(function (ReviewTranslation $t) {
                $state = match (true) {
                    $t->status === PublicationStatus::Draft => 'draft',
                    $t->published_at?->isFuture() === true => 'scheduled',
                    default => 'published',
                };

                return strtoupper($t->locale->value).' '.$state;
            })
            ->implode(' · ');
    }
}
