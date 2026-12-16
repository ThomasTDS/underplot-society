<?php

namespace App\Console\Commands;

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Models\ArticleTranslation;
use App\Models\Walkthrough;
use App\Models\WalkthroughTranslation;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * Creates a walkthrough as a draft from a JSON file, for review and publication in
 * the panel. It never publishes and never changes a walkthrough that exists: a
 * slug already taken in a language stops the import. Any languages can come in
 * the file; the missing ones are added in the panel before publishing.
 *
 * {
 *   "game": {"platform": "PlayStation", "developer": "…", "publisher": "…",
 *            "release_year": 1998, "franchise": "…", "alternative_names": "…"},
 *   "translations": {
 *     "pt-br": {"title": "…", "slug": "optional", "summary": "…",
 *               "genres": ["RPG"], "body": "Markdown",
 *               "seo_title": "optional", "seo_description": "optional"}
 *   }
 * }
 */
class ImportWalkthrough extends Command
{
    protected $signature = 'walkthrough:import
        {file : The JSON file, or - to read it from standard input}
        {--check : Only check the file; save nothing}';

    protected $description = 'Create a walkthrough as a draft from a JSON file';

    public function handle(): int
    {
        $file = (string) $this->argument('file');
        $json = $file === '-' ? stream_get_contents(STDIN) : @file_get_contents($file);

        if ($json === false) {
            $this->components->error("Cannot read {$file}.");

            return self::FAILURE;
        }

        $data = json_decode((string) preg_replace('/^\xEF\xBB\xBF/', '', $json), true);

        if (! is_array($data)) {
            $this->components->error('The file is not valid JSON: '.json_last_error_msg().'.');

            return self::FAILURE;
        }

        $data = $this->withSlugs($data);
        $validator = Validator::make($data, $this->rules($data));

        if ($validator->fails()) {
            foreach ($validator->errors()->all() as $error) {
                $this->components->error($error);
            }

            return self::FAILURE;
        }

        /** @var array{game: array<string, mixed>, translations: array<string, array<string, mixed>>} $valid */
        $valid = $validator->validated();

        foreach ($valid['translations'] as $locale => $translation) {
            $this->components->twoColumnDetail("{$locale}: {$translation['title']}", "/{$locale}/walkthroughs/{$translation['slug']}");
        }

        if ($this->option('check')) {
            $this->components->info('The file is valid. Nothing was saved (--check).');

            return self::SUCCESS;
        }

        $walkthrough = DB::transaction(function () use ($valid) {
            $game = $valid['game'];
            $walkthrough = Walkthrough::create([
                'platform' => $game['platform'],
                'developer' => $game['developer'] ?? null,
                'publisher' => $game['publisher'] ?? null,
                'release_year' => $game['release_year'] ?? null,
                'franchise' => $game['franchise'] ?? null,
                'alternative_names' => $game['alternative_names'] ?? null,
            ]);

            foreach ($valid['translations'] as $locale => $translation) {
                $walkthrough->translations()->create([
                    'locale' => $locale,
                    'slug' => $translation['slug'],
                    'title' => $translation['title'],
                    'summary' => $translation['summary'],
                    'genres' => array_values($translation['genres']),
                    'body' => $translation['body'],
                    'seo_title' => $translation['seo_title'] ?? null,
                    'seo_description' => $translation['seo_description'] ?? null,
                    'status' => PublicationStatus::Draft,
                ]);
            }

            return $walkthrough;
        });

        $missing = array_map(fn (Locale $l) => $l->value, $walkthrough->missingLocales());
        $this->components->info("Walkthrough #{$walkthrough->id} created as a draft.");

        if ($missing !== []) {
            $this->components->warn('Missing before it can be published: '.implode(', ', $missing).'.');
        }

        return self::SUCCESS;
    }

    /**
     * Fills an empty slug from the title, as the panel does.
     *
     * @param  array<mixed>  $data
     * @return array<mixed>
     */
    private function withSlugs(array $data): array
    {
        if (! isset($data['translations']) || ! is_array($data['translations'])) {
            return $data;
        }

        foreach ($data['translations'] as $locale => $translation) {
            if (is_array($translation) && blank($translation['slug'] ?? null) && is_string($translation['title'] ?? null)) {
                $data['translations'][$locale]['slug'] = Str::limit(Str::slug($translation['title']), 150, '');
            }
        }

        return $data;
    }

    /**
     * The panel's rules for the same fields.
     *
     * @param  array<mixed>  $data
     * @return array<string, mixed>
     */
    private function rules(array $data): array
    {
        $rules = [
            'game' => ['required', 'array'],
            'game.platform' => ['required', 'string', 'max:120'],
            'game.developer' => ['nullable', 'string', 'max:120'],
            'game.publisher' => ['nullable', 'string', 'max:120'],
            'game.release_year' => ['nullable', 'integer', 'min:1950', 'max:2100'],
            'game.franchise' => ['nullable', 'string', 'max:120'],
            'game.alternative_names' => ['nullable', 'string', 'max:200'],
            'translations' => ['required', 'array', 'min:1'],
        ];

        $translations = is_array($data['translations'] ?? null) ? $data['translations'] : [];

        foreach (array_keys($translations) as $locale) {
            $key = 'translations.'.$locale;
            $rules[$key] = ['required', 'array'];

            if (! in_array((string) $locale, Locale::values(), true)) {
                $rules[$key][] = Rule::in([]);

                continue;
            }

            $rules += [
                "{$key}.title" => ['required', 'string', 'max:200'],
                "{$key}.slug" => [
                    'required', 'string', 'max:150', 'regex:'.ArticleTranslation::SLUG_PATTERN,
                    Rule::unique('walkthrough_translations', 'slug')->where('locale', $locale),
                ],
                "{$key}.summary" => ['required', 'string', 'max:500'],
                "{$key}.genres" => ['required', 'array', 'min:1', 'max:'.WalkthroughTranslation::MAX_GENRES],
                "{$key}.genres.*" => ['required', 'string', 'max:40'],
                "{$key}.body" => ['required', 'string'],
                "{$key}.seo_title" => ['nullable', 'string', 'max:70'],
                "{$key}.seo_description" => ['nullable', 'string', 'max:160'],
            ];
        }

        return $rules;
    }
}
