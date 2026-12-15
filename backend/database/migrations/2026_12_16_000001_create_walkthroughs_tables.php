<?php

use App\Enums\Locale;
use App\Enums\PublicationStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // What the three language versions of a walkthrough share: its own number
        // sequence, the cover, and the game's details that are the same in every
        // language. Every game detail is optional; the site shows only those filled in.
        Schema::create('walkthroughs', function (Blueprint $table) {
            $table->id();
            // "Nº 003", separate from the articles' numbers. Given on the first publication.
            $table->unsignedInteger('number')->nullable()->unique();
            $table->foreignId('cover_media_id')->nullable()->constrained('media')->nullOnDelete();
            $table->string('platform', 120)->nullable();
            $table->string('developer', 120)->nullable();
            $table->string('publisher', 120)->nullable();
            $table->unsignedSmallInteger('release_year')->nullable();
            $table->string('alternative_names', 200)->nullable();
            $table->string('franchise', 120)->nullable();
            $table->timestamps();
        });

        Schema::create('walkthrough_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('walkthrough_id')->constrained()->cascadeOnDelete();
            $table->enum('locale', Locale::values());
            $table->string('slug', 150);
            $table->string('title', 200);
            // The game's synopsis, shown in the cards.
            $table->text('summary');
            // One or two genres, in this language.
            $table->json('genres')->nullable();
            // Markdown; each "##" heading is a chapter of the table of contents.
            $table->longText('body');
            $table->enum('status', PublicationStatus::values())->default(PublicationStatus::Draft->value);
            // Set when published; a future date schedules the publication.
            $table->timestampTz('published_at')->nullable();
            $table->string('seo_title', 70)->nullable();
            $table->string('seo_description', 160)->nullable();
            $table->timestamps();

            $table->unique(['walkthrough_id', 'locale']);
            $table->unique(['locale', 'slug']);
            $table->index(['locale', 'status', 'published_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('walkthrough_translations');
        Schema::dropIfExists('walkthroughs');
    }
};
