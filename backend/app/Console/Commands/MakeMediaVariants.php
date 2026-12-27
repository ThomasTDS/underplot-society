<?php

namespace App\Console\Commands;

use App\Media\InvalidMedia;
use App\Media\MediaLibrary;
use App\Models\Media;
use Illuminate\Console\Command;

/**
 * Makes the smaller copies of images stored before they existed (or that lack one).
 * Changes no image and no text: it only adds files next to each one. Safe to repeat.
 * Runs at every deploy, after the migrations: an image it cannot read is reported and
 * skipped (it keeps showing at full size), never a reason to stop the deploy.
 */
class MakeMediaVariants extends Command
{
    protected $signature = 'media:variants';

    protected $description = 'Make the smaller copies every image lacks';

    public function handle(MediaLibrary $library): int
    {
        $made = 0;

        foreach (Media::query()->orderBy('id')->lazy() as $media) {
            try {
                $made += $library->makeVariants($media);
            } catch (InvalidMedia $e) {
                $this->components->error("#{$media->id}: {$e->getMessage()}");
            }
        }

        $this->components->info("{$made} smaller copies made.");

        return self::SUCCESS;
    }
}
