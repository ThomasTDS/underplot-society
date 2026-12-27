<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Smaller copies of the image, for cards and phones: a list of
        // {path, width, height}, narrowest first. Null until they are made
        // (php artisan media:variants makes them for images stored before).
        Schema::table('media', function (Blueprint $table) {
            $table->json('variants')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropColumn('variants');
        });
    }
};
