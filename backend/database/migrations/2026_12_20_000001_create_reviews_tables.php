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
        // What the three language versions of a review share: its category, its own
        // number sequence, the cover, and the details that read the same in every
        // language. Which details apply depends on the category; all are optional and
        // the site shows only those filled in.
        Schema::create('reviews', function (Blueprint $table) {
            $table->id();
            $table->enum('category', ReviewCategory::values());
            // "Nº 003", separate from articles and walkthroughs. Given on the first publication.
            $table->unsignedInteger('number')->nullable()->unique();
            $table->foreignId('cover_media_id')->nullable()->constrained('media')->nullOnDelete();
            // Games.
            $table->string('platform', 120)->nullable();
            $table->string('developer', 120)->nullable();
            // Card games: the game (Magic: The Gathering) and the set reviewed.
            $table->string('card_game', 120)->nullable();
            $table->string('card_set', 120)->nullable();
            // Tabletop RPG: the rules system.
            $table->string('rpg_system', 120)->nullable();
            // Games and tabletop RPG.
            $table->string('publisher', 120)->nullable();
            $table->unsignedSmallInteger('release_year')->nullable();
            $table->timestamps();

            $table->index('category');
        });

        Schema::create('review_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_id')->constrained()->cascadeOnDelete();
            $table->enum('locale', Locale::values());
            $table->string('slug', 150);
            $table->string('title', 200);
            // Shown in the cards.
            $table->text('summary');
            // Games only: one or two genres, in this language.
            $table->json('genres')->nullable();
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
