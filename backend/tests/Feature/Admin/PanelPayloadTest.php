<?php

namespace Tests\Feature\Admin;

use Livewire\Exceptions\PayloadTooLargeException;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * The panel's form updates carry the whole form: a walkthrough's three texts can
 * pass Livewire's default limit of 1 MB. config/livewire.php allows 5 MiB, the same
 * as the front server (docker/Caddyfile; e2e slow-clients.spec.ts checks that side).
 */
class PanelPayloadTest extends TestCase
{
    private function update(int $bytes): void
    {
        $body = json_encode(['components' => [['snapshot' => str_repeat('a', $bytes), 'updates' => [], 'calls' => []]]]);

        $this->withoutMiddleware()->call('POST', Livewire::getUpdateUri(), [], [], [], [
            'CONTENT_TYPE' => 'application/json',
            'HTTP_X_LIVEWIRE' => '1',
        ], (string) $body);
    }

    public function test_a_form_of_a_few_megabytes_reaches_the_panel(): void
    {
        $this->withoutExceptionHandling();

        try {
            $this->update(3 * 1024 * 1024);
        } catch (PayloadTooLargeException $e) {
            $this->fail($e->getMessage());
        } catch (\Throwable) {
            // The made-up snapshot is refused further on: the size was accepted.
        }

        $this->addToAssertionCount(1);
    }

    public function test_a_form_over_five_megabytes_is_refused(): void
    {
        $this->withoutExceptionHandling();
        $this->expectException(PayloadTooLargeException::class);

        $this->update(5 * 1024 * 1024 + 1);
    }
}
