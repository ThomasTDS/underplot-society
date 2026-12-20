<?php

namespace Database\Seeders;

use App\Enums\Locale;
use App\Models\Area;
use App\Models\Article;
use App\Models\ArticleTranslation;
use App\Enums\ReviewCategory;
use App\Models\Review;
use App\Models\ReviewTranslation;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Carbon\CarbonInterface;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Sample articles, a sample walkthrough and a sample review of each category for staging and the end-to-end tests, in
 * all three languages.
 * Every title starts with "Sample", so they are easy to find and delete before
 * launch. Safe to run again: existing samples are left alone.
 *
 *     php artisan db:seed --class=SampleContentSeeder --force
 */
class SampleContentSeeder extends Seeder
{
    /** @var array<string, array{position: int, names: array<string, string>}> */
    private const AREAS = [
        'technology' => ['position' => 1, 'names' => ['en' => 'Technology', 'pt-br' => 'Tecnologia', 'es' => 'Tecnología']],
        'culture' => ['position' => 2, 'names' => ['en' => 'Culture', 'pt-br' => 'Cultura', 'es' => 'Cultura']],
    ];

    public function run(): void
    {
        DB::transaction(function () {
            $areas = [];
            foreach (self::AREAS as $key => $area) {
                $areas[$key] = $this->area($area['position'], $area['names']);
            }

            foreach ($this->articles() as $index => [$area, $texts]) {
                $this->article($areas[$area], $texts, now()->subDays(10 - $index));
            }

            $this->walkthrough(now()->subDays(5));
            $this->reviews(now()->subDays(4));
        });
    }

    /**
     * @param  array<string, string>  $names
     */
    private function area(int $position, array $names): Area
    {
        $existing = Area::whereHas('translations', fn ($q) => $q->where('locale', Locale::En)->where('slug', $this->slug($names['en'])))->first();
        if ($existing !== null) {
            return $existing;
        }

        $area = Area::create(['position' => $position]);
        foreach ($names as $locale => $name) {
            $area->translations()->create(['locale' => $locale, 'name' => $name, 'slug' => $this->slug($name)]);
        }

        return $area;
    }

    /**
     * @param  array<string, array{slug: string, title: string, summary: string, body: string, facts?: list<array{label: string, value: string}>}>  $texts
     */
    private function article(Area $area, array $texts, CarbonInterface $publishedAt): void
    {
        $existing = ArticleTranslation::where('locale', Locale::En)->where('slug', $texts['en']['slug'])->first();
        if ($existing !== null) {
            // Samples seeded before the fact sheet existed get it now.
            foreach ($existing->article->translations as $translation) {
                if ($translation->facts === null && isset($texts[$translation->locale->value]['facts'])) {
                    $translation->update(['facts' => $texts[$translation->locale->value]['facts']]);
                }
            }

            return;
        }

        $article = Article::create(['area_id' => $area->id]);
        foreach ($texts as $locale => $text) {
            $article->translations()->create(['locale' => $locale] + $text);
        }
        $article->publish($publishedAt);
    }

    /**
     * A walkthrough with chapters and parts, for the table of contents, and a game
     * with some details left empty, which the page must not show.
     */
    private function walkthrough(CarbonInterface $publishedAt): void
    {
        if (WalkthroughTranslation::where('locale', Locale::En)->where('slug', 'sample-a-first-walkthrough')->exists()) {
            return;
        }

        $body = fn (string $intro, array $h) => <<<MD
            {$intro}

            ## {$h[0]}

            {$intro}

            ### {$h[1]}

            - {$h[2]}
            - {$h[3]}

            ### {$h[4]}

            {$intro}

            ## {$h[5]}

            {$intro}
            MD;

        $walkthrough = Walkthrough::create([
            'platform' => 'PlayStation',
            'developer' => 'Sample Studio',
            'release_year' => 1998,
            'franchise' => 'Sample Saga',
        ]);
        foreach ([
            'en' => ['slug' => 'sample-a-first-walkthrough', 'title' => 'Sample: a first walkthrough', 'summary' => 'A sample game synopsis, to check the walkthrough card, list and page.', 'genres' => ['RPG', 'Adventure'], 'body' => $body('Sample walkthrough text.', ['Getting started', 'The first town', 'Buy a map', 'Talk to everyone', 'Shops', 'The forest'])],
            'pt-br' => ['slug' => 'exemplo-um-primeiro-guia', 'title' => 'Exemplo: um primeiro guia', 'summary' => 'Uma sinopse de jogo de exemplo, para conferir o card, a lista e a página do guia.', 'genres' => ['RPG', 'Aventura'], 'body' => $body('Texto de guia de exemplo.', ['Começando', 'A primeira cidade', 'Compre um mapa', 'Fale com todos', 'Lojas', 'A floresta'])],
            'es' => ['slug' => 'ejemplo-una-primera-guia', 'title' => 'Ejemplo: una primera guía', 'summary' => 'Una sinopsis de juego de ejemplo, para revisar la tarjeta, la lista y la página de la guía.', 'genres' => ['RPG', 'Aventura'], 'body' => $body('Texto de guía de ejemplo.', ['Empezando', 'El primer pueblo', 'Compra un mapa', 'Habla con todos', 'Tiendas', 'El bosque'])],
        ] as $locale => $text) {
            $walkthrough->translations()->create(['locale' => $locale] + $text);
        }
        $walkthrough->publish($publishedAt);
    }

    /**
     * A review in each category, with its own details; the card game one leaves its
     * set empty, which the page must not show.
     */
    private function reviews(CarbonInterface $publishedAt): void
    {
        $samples = [
            [ReviewCategory::Games, ['platform' => 'PlayStation 5', 'developer' => 'Sample Studio', 'release_year' => 2024], ['RPG'], [
                'en' => ['sample-a-game-review', 'Sample: a game review'],
                'pt-br' => ['exemplo-uma-review-de-jogo', 'Exemplo: uma review de jogo'],
                'es' => ['ejemplo-una-resena-de-juego', 'Ejemplo: una reseña de juego'],
            ]],
            [ReviewCategory::Cardgame, ['card_game' => 'Sample Card Game'], [], [
                'en' => ['sample-a-card-game-review', 'Sample: a card game review'],
                'pt-br' => ['exemplo-uma-review-de-cardgame', 'Exemplo: uma review de cardgame'],
                'es' => ['ejemplo-una-resena-de-juego-de-cartas', 'Ejemplo: una reseña de juego de cartas'],
            ]],
            [ReviewCategory::Rpg, ['rpg_system' => 'Sample System', 'publisher' => 'Sample Press', 'release_year' => 2020], [], [
                'en' => ['sample-an-rpg-review', 'Sample: an RPG review'],
                'pt-br' => ['exemplo-uma-review-de-rpg', 'Exemplo: uma review de RPG'],
                'es' => ['ejemplo-una-resena-de-rpg', 'Ejemplo: una reseña de RPG'],
            ]],
        ];
        $texts = [
            'en' => ['A sample review, to check the card, the list and the page.', 'Sample review text.', 'Verdict'],
            'pt-br' => ['Uma review de exemplo, para conferir o card, a lista e a página.', 'Texto de review de exemplo.', 'Veredito'],
            'es' => ['Una reseña de ejemplo, para revisar la tarjeta, la lista y la página.', 'Texto de reseña de ejemplo.', 'Veredicto'],
        ];

        foreach ($samples as $i => [$category, $details, $genres, $titles]) {
            if (ReviewTranslation::where('locale', Locale::En)->where('slug', $titles['en'][0])->exists()) {
                continue;
            }

            $review = Review::create(['category' => $category] + $details);
            foreach ($titles as $locale => [$slug, $title]) {
                [$summary, $text, $heading] = $texts[$locale];
                $review->translations()->create([
                    'locale' => $locale,
                    'slug' => $slug,
                    'title' => $title,
                    'summary' => $summary,
                    'genres' => $genres,
                    'body' => "{$text}\n\n## {$heading}\n\n{$text}",
                ]);
            }
            $review->publish($publishedAt->copy()->addHours($i));
        }
    }

    private function slug(string $name): string
    {
        return Str::slug($name);
    }

    /**
     * @return list<array{string, array<string, array{slug: string, title: string, summary: string, body: string, facts?: list<array{label: string, value: string}>}>}>
     */
    private function articles(): array
    {
        $body = fn (string $intro, string $heading, string $item1, string $item2, string $quote, string $code = 'Example code') => <<<MD
            {$intro}

            ## {$heading}

            - {$item1}
            - {$item2}

            > {$quote}

            {$code}: `const answer = 42;`

            [Underplot Society](https://underplotsociety.com.br)
            MD;

        return [
            ['technology', [
                'en' => ['slug' => 'sample-reading-the-fine-print', 'title' => 'Sample: reading the fine print of the tools we use', 'summary' => 'A sample article to check the list, the filter and the article page.', 'body' => $body('This is sample text for staging.', 'What to look for', 'Who owns the data', 'What happens when the service ends', 'Every tool is also a decision.'), 'facts' => [['label' => 'Topic', 'value' => 'Terms of service'], ['label' => 'Format', 'value' => 'Essay']]],
                'pt-br' => ['slug' => 'exemplo-lendo-as-letras-miudas', 'title' => 'Exemplo: lendo as letras miúdas das ferramentas que usamos', 'summary' => 'Um artigo de exemplo para conferir a lista, o filtro e a página do artigo.', 'body' => $body('Este é um texto de exemplo para o staging.', 'O que observar', 'Quem é dono dos dados', 'O que acontece quando o serviço acaba', 'Toda ferramenta também é uma decisão.', 'Exemplo de código'), 'facts' => [['label' => 'Tema', 'value' => 'Termos de uso'], ['label' => 'Formato', 'value' => 'Ensaio']]],
                'es' => ['slug' => 'ejemplo-leyendo-la-letra-pequena', 'title' => 'Ejemplo: leyendo la letra pequeña de las herramientas que usamos', 'summary' => 'Un artículo de ejemplo para revisar la lista, el filtro y la página del artículo.', 'body' => $body('Este es un texto de ejemplo para staging.', 'Qué observar', 'Quién es dueño de los datos', 'Qué pasa cuando el servicio termina', 'Toda herramienta también es una decisión.', 'Código de ejemplo'), 'facts' => [['label' => 'Tema', 'value' => 'Términos de uso'], ['label' => 'Formato', 'value' => 'Ensayo']]],
            ]],
            ['culture', [
                'en' => ['slug' => 'sample-stories-beneath-the-surface', 'title' => 'Sample: stories beneath the surface', 'summary' => 'A second sample, in another area, to test the filter.', 'body' => $body('Sample text in the Culture area.', 'Layers', 'What is said', 'What is left out', 'The plot is rarely where it seems.')],
                'pt-br' => ['slug' => 'exemplo-historias-sob-a-superficie', 'title' => 'Exemplo: histórias sob a superfície', 'summary' => 'Um segundo exemplo, em outra área, para testar o filtro.', 'body' => $body('Texto de exemplo na área Cultura.', 'Camadas', 'O que é dito', 'O que fica de fora', 'A trama raramente está onde parece.', 'Exemplo de código')],
                'es' => ['slug' => 'ejemplo-historias-bajo-la-superficie', 'title' => 'Ejemplo: historias bajo la superficie', 'summary' => 'Un segundo ejemplo, en otra área, para probar el filtro.', 'body' => $body('Texto de ejemplo en el área Cultura.', 'Capas', 'Lo que se dice', 'Lo que queda fuera', 'La trama rara vez está donde parece.', 'Código de ejemplo')],
            ]],
            ['technology', [
                'en' => ['slug' => 'sample-a-third-article', 'title' => 'Sample: a third article', 'summary' => 'A third sample, so the home page has more than one recent article.', 'body' => $body('More sample text.', 'Notes', 'First note', 'Second note', 'Short and simple.')],
                'pt-br' => ['slug' => 'exemplo-um-terceiro-artigo', 'title' => 'Exemplo: um terceiro artigo', 'summary' => 'Um terceiro exemplo, para a página inicial ter mais de um artigo recente.', 'body' => $body('Mais texto de exemplo.', 'Notas', 'Primeira nota', 'Segunda nota', 'Curto e simples.', 'Exemplo de código')],
                'es' => ['slug' => 'ejemplo-un-tercer-articulo', 'title' => 'Ejemplo: un tercer artículo', 'summary' => 'Un tercer ejemplo, para que la página de inicio tenga más de un artículo reciente.', 'body' => $body('Más texto de ejemplo.', 'Notas', 'Primera nota', 'Segunda nota', 'Corto y simple.', 'Código de ejemplo')],
            ]],
        ];
    }
}
