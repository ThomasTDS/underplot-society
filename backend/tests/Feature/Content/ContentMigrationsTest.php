<?php

namespace Tests\Feature\Content;

use Illuminate\Foundation\Testing\DatabaseMigrations;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

/**
 * Every migration can be reversed: rolling all of them back leaves nothing behind,
 * and running them again rebuilds the schema.
 */
class ContentMigrationsTest extends TestCase
{
    use DatabaseMigrations;

    private const TABLES = [
        'users', 'media', 'media_translations', 'areas', 'area_translations', 'articles', 'article_translations',
    ];

    public function test_every_migration_can_be_rolled_back_and_run_again(): void
    {
        $this->assertSchemaComplete();

        $this->assertSame(0, Artisan::call('migrate:reset'));

        foreach (self::TABLES as $table) {
            $this->assertFalse(Schema::hasTable($table), "$table survived the rollback.");
        }

        $this->assertSame(0, Artisan::call('migrate'));

        $this->assertSchemaComplete();
    }

    private function assertSchemaComplete(): void
    {
        foreach (self::TABLES as $table) {
            $this->assertTrue(Schema::hasTable($table), "$table is missing.");
        }

        $this->assertTrue(Schema::hasColumns('users', ['app_authentication_secret', 'app_authentication_recovery_codes']));
        $this->assertTrue(Schema::hasColumn('articles', 'number'));
        $this->assertTrue(Schema::hasColumn('article_translations', 'facts'));
    }

    public function test_articles_published_before_numbers_existed_are_numbered_in_publication_order(): void
    {
        $migration = 'database/migrations/2026_12_12_000001_add_number_and_facts_to_articles.php';
        $this->assertSame(0, Artisan::call('migrate:rollback', ['--path' => $migration]));

        $area = DB::table('areas')->insertGetId(['position' => 1, 'created_at' => now(), 'updated_at' => now()]);
        $article = fn (?string $publishedAt, string $status = 'published') => tap(
            DB::table('articles')->insertGetId(['area_id' => $area, 'created_at' => now(), 'updated_at' => now()]),
            fn (int $id) => DB::table('article_translations')->insert([
                'article_id' => $id, 'locale' => 'en', 'slug' => "a-$id", 'title' => 'T', 'summary' => 'S', 'body' => 'B',
                'status' => $status, 'published_at' => $publishedAt, 'created_at' => now(), 'updated_at' => now(),
            ]),
        );
        $later = $article('2026-03-01 10:00:00');
        $draft = $article(null, 'draft');
        $earlier = $article('2026-01-01 10:00:00');

        $this->assertSame(0, Artisan::call('migrate', ['--path' => $migration]));

        $number = fn (int $id) => DB::table('articles')->where('id', $id)->value('number');
        $this->assertSame(1, $number($earlier));
        $this->assertSame(2, $number($later));
        $this->assertNull($number($draft));
    }
}
