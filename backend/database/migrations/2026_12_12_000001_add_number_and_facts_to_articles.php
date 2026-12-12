<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // "Nº 003": one number per article, the same in every language. Given on the
        // first publication, so drafts that never go out leave no gaps.
        Schema::table('articles', function (Blueprint $table) {
            $table->unsignedInteger('number')->nullable()->unique()->after('id');
        });

        // The fact sheet: short label and value pairs (Game: Monster Rancher), written
        // in each language.
        Schema::table('article_translations', function (Blueprint $table) {
            $table->json('facts')->nullable()->after('body');
        });

        // Articles already published get numbers in the order they first went out.
        $published = DB::table('articles')
            ->join('article_translations', 'article_translations.article_id', '=', 'articles.id')
            ->whereNotNull('article_translations.published_at')
            ->where('article_translations.status', 'published')
            ->groupBy('articles.id')
            ->orderByRaw('MIN(article_translations.published_at), articles.id')
            ->pluck('articles.id');

        foreach ($published as $index => $id) {
            DB::table('articles')->where('id', $id)->update(['number' => $index + 1]);
        }
    }

    public function down(): void
    {
        Schema::table('article_translations', function (Blueprint $table) {
            $table->dropColumn('facts');
        });
        Schema::table('articles', function (Blueprint $table) {
            $table->dropUnique(['number']);
            $table->dropColumn('number');
        });
    }
};
