<?php

namespace App\Enums;

/**
 * The three kinds of review, each with its own page on the site. The value is also
 * the address segment (/reviews/games).
 */
enum ReviewCategory: string
{
    case Games = 'games';
    case Cardgame = 'cardgame';
    case Rpg = 'rpg';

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
            self::Games => 'Games',
            self::Cardgame => 'Card games',
            self::Rpg => 'Tabletop RPG',
        };
    }
}
