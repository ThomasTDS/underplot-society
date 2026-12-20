<?php

namespace App\Enums;

/**
 * The three kinds of review. The value is also the filter's address segment
 * (/reviews/card-games).
 */
enum ReviewCategory: string
{
    case Videogames = 'videogames';
    case CardGames = 'card-games';
    case TabletopRpg = 'tabletop-rpg';

    /**
     * @return list<string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    public function label(): string
    {
        return match ($this) {
            self::Videogames => 'Video games',
            self::CardGames => 'Cardgame',
            self::TabletopRpg => 'Tabletop RPG',
        };
    }
}
