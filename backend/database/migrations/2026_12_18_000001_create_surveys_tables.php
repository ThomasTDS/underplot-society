<?php

use App\Enums\Locale;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // A survey the site invites readers to, through the button at the bottom of
        // every page. The form itself lives on an outside service: the site keeps
        // only the invitation and the link, never an answer.
        Schema::create('surveys', function (Blueprint $table) {
            $table->id();
            // For the panel only.
            $table->string('name', 120);
            $table->boolean('active')->default(false);
            // Optional: after this moment the site stops showing it.
            $table->timestampTz('ends_at')->nullable();
            $table->timestamps();
        });

        Schema::create('survey_translations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('survey_id')->constrained()->cascadeOnDelete();
            $table->enum('locale', Locale::values());
            $table->string('title', 80);
            $table->string('text', 300);
            // The form in this language (https).
            $table->string('url', 500);
            $table->timestamps();

            $table->unique(['survey_id', 'locale']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('survey_translations');
        Schema::dropIfExists('surveys');
    }
};
