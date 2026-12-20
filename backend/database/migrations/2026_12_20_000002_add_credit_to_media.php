<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Who made the image or owns it ("Art: Nintendo"), the same in every language.
        // Optional; shown under a review's cover.
        Schema::table('media', function (Blueprint $table) {
            $table->string('credit', 200)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('media', function (Blueprint $table) {
            $table->dropColumn('credit');
        });
    }
};
