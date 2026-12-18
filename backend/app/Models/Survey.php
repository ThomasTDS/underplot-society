<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Database\Factories\SurveyFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * An invitation to answer a survey on an outside service. While one is current, the
 * button at the bottom of every page shows it, with a mark that it is new; with none,
 * the button is not there. The newest current survey wins.
 *
 * @property int $id
 * @property string $name For the panel only
 * @property bool $active
 * @property CarbonImmutable|null $ends_at
 * @property CarbonImmutable $updated_at
 */
#[Fillable(['name', 'active', 'ends_at'])]
class Survey extends Model
{
    /** @use HasFactory<SurveyFactory> */
    use HasFactory;

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'active' => 'boolean',
            'ends_at' => 'immutable_datetime',
            'updated_at' => 'immutable_datetime',
        ];
    }

    /**
     * Active, and not past its end.
     *
     * @param  Builder<self>  $query
     */
    #[Scope]
    protected function current(Builder $query): void
    {
        $query->where('active', true)
            ->where(fn (Builder $q) => $q->whereNull('ends_at')->orWhere('ends_at', '>', now()));
    }

    /**
     * @return HasMany<SurveyTranslation, $this>
     */
    public function translations(): HasMany
    {
        return $this->hasMany(SurveyTranslation::class);
    }
}
