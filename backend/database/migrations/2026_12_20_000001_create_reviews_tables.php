<?php

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use App\Enums\ReviewCategory;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // What the three language versions of a review share: its kind, its own number
        // sequence, the cover, and the fact sheet's proper names, which read the same
        // in every language. Only the game is required; the site shows only the
        // entries filled in.
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->enum('category', ReviewCategory::values());
            // "Nº 003", separate from articles and walkthroughs. Given on the first publication.
            $table->unsignedInteger('number')->nullable()->unique();
            $table->foreignId('cover_media_id')->nullable()->constrained('media')->nullOnDelete();
            // The game's name, or the brand of the card game or RPG.
            $table->string('game', 120);
            // Video games only.
            $table->string('platform', 120)->nullable();
            // Only a year ("1998") or a full date ("1994-03-12"), shown as entered.
            $table->string('release', 10)->nullable();
            $table->string('developer', 120)->nullable();
            // Publisher of a video game; publishing house of a card game or RPG.
            $table->string('publisher', 120)->nullable();
            $table->timestamps();

            $table->index('category');
        });

        Schema::create('review_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_id')->constrained()->cascadeOnDelete();
            $table->enum('locale', Locale::values());
            $table->string('slug', 150);
            $table->string('title', 200);
            // For search results and the "coming soon" card.
            $table->text('summary');
            // The verdict in one sentence: on the card and at the end of the review.
            $table->string('verdict', 250);
            // Video games only.
            $table->string('genre', 80)->nullable();
            // Card games and tabletop RPG: the item reviewed (core rulebook, starter deck).
            $table->string('product', 120)->nullable();
            // Card games only (Commander, two players).
            $table->string('format', 120)->nullable();
            // Markdown.
            $table->longText('body');
            $table->enum('status', PublicationStatus::values())->default(PublicationStatus::Draft->value);
            // Set when published; a future date schedules the publication.
            $table->timestampTz('published_at')->nullable();
            $table->string('seo_title', 70)->nullable();
            $table->string('seo_description', 160)->nullable();
            $table->timestamps();

            $table->unique(['review_id', 'locale']);
            $table->unique(['locale', 'slug']);
            $table->index(['locale', 'status', 'published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('review_translations');
        Schema::dropIfExists('reviews');
    }
};
