<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Where visits come from, as daily totals per kind of source: the site a visitor
 * came from (its host name), the campaign in the link (utm_source) and the country.
 * One kind per row, never crossed with another kind or with a page: with little
 * traffic, crossing them could single out a person. No address, user agent, full
 * URL or identifier is stored.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('traffic_sources', function (Blueprint $table) {
            $table->id();
            $table->date('day');
            $table->string('kind', 10);
            $table->string('value', 253);
            $table->unsignedInteger('count')->default(0);

            $table->unique(['day', 'kind', 'value']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('traffic_sources');
    }
};
