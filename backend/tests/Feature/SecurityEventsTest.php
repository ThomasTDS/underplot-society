<?php

namespace Tests\Feature;

use App\Filament\Auth\Login;
use App\Support\SecurityLog;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Log;
use Livewire\Livewire;
use Tests\TestCase;

/**
 * Item 17.3: the events the servers' alert script reads from the log.
 */
class SecurityEventsTest extends TestCase
{
    use RefreshDatabase;

    /** @var list<array{string, array<string, mixed>}> */
    private array $events = [];

    protected function setUp(): void
    {
        parent::setUp();

        Log::listen(function ($message) {
            if (isset($message->context['security_event'])) {
                $this->events[] = [$message->context['security_event'], $message->context];
            }
        });
    }

    /**
     * @return list<string>
     */
    private function eventNames(): array
    {
        return array_column($this->events, 0);
    }

    private function failLogin(string $email = 'someone@example.com'): void
    {
        Livewire::test(Login::class)
            ->fillForm(['email' => $email, 'password' => 'wrong password'])
            ->call('authenticate');
    }

    public function test_an_account_lock_is_one_event_naming_the_account_without_its_email(): void
    {
        foreach (range(1, Login::MAX_FAILURES + 2) as $attempt) {
            $this->failLogin();
            $this->travel(61)->seconds();
        }

        $locks = array_values(array_filter($this->events, fn ($e) => $e[0] === SecurityLog::ADMIN_LOGIN_LOCKED));
        $this->assertCount(1, $locks);
        $this->assertSame(SecurityLog::account('someone@example.com'), $locks[0][1]['account']);
        $this->assertStringNotContainsString('someone', json_encode($this->events, JSON_THROW_ON_ERROR));
    }

    public function test_each_refusal_by_the_per_address_limit_is_an_event(): void
    {
        foreach (range(1, 7) as $attempt) {
            $this->failLogin();
        }

        $this->assertSame(
            [SecurityLog::ADMIN_LOGIN_THROTTLED, SecurityLog::ADMIN_LOGIN_THROTTLED],
            $this->eventNames(),
        );
    }

    public function test_a_burst_of_4xx_is_one_event_a_minute(): void
    {
        config(['security.burst_4xx_per_minute' => 5]);

        foreach (range(1, 12) as $request) {
            $this->get('/api/no-such-path')->assertNotFound();
        }
        $this->assertSame([SecurityLog::BURST_4XX], $this->eventNames());

        $this->travel(1)->minutes();
        foreach (range(1, 5) as $request) {
            $this->get('/api/no-such-path');
        }
        $this->assertSame([SecurityLog::BURST_4XX, SecurityLog::BURST_4XX], $this->eventNames());
    }

    public function test_a_burst_of_429_is_its_own_event(): void
    {
        config(['api.rate_limit' => 2, 'security.burst_429_per_minute' => 3]);

        foreach (range(1, 6) as $request) {
            $this->getJson('/api/v1/en/areas');
        }

        $this->assertSame([SecurityLog::BURST_429], $this->eventNames());
    }

    public function test_successful_requests_count_for_nothing(): void
    {
        config(['security.burst_4xx_per_minute' => 1, 'security.burst_429_per_minute' => 1]);

        $this->getJson('/api/v1/en/areas')->assertOk();

        $this->assertSame([], $this->eventNames());
    }
}
