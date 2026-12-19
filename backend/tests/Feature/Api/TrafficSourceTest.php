<?php

namespace Tests\Feature\Api;

use App\Models\PageView;
use App\Models\TrafficSource;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\HttpFoundation\Response;
use Tests\TestCase;

class TrafficSourceTest extends TestCase
{
    use RefreshDatabase;

    private const SECRET = 'a-test-secret-that-is-at-least-32-chars-long';

    private const URL = '/api/internal/page-views';

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'services.site.revalidate_secret' => self::SECRET,
            'api.client_ip_header' => 'CF-Connecting-IP',
            'analytics.own_domains' => ['underplotsociety.com.br'],
        ]);
    }

    public function test_an_arrival_counts_its_site_campaign_and_country(): void
    {
        $this->send(['referrer' => 'https://www.linkedin.com/feed/update/123?x=1', 'utm' => 'LinkedIn', 'country' => 'br'])
            ->assertNoContent();

        $this->assertSame(['country' => 'BR', 'referrer' => 'linkedin.com', 'utm' => 'linkedin'], $this->counted(1));
        $this->assertSame(1, PageView::sole()->views);
    }

    public function test_repeated_arrivals_add_up_in_the_same_rows(): void
    {
        foreach (range(1, 3) as $_) {
            $this->send(['referrer' => 'https://linkedin.com/', 'utm' => 'linkedin', 'country' => 'BR'])->assertNoContent();
        }

        $this->assertSame(3, TrafficSource::query()->count());
        $this->assertSame([3, 3, 3], TrafficSource::query()->orderBy('kind')->pluck('count')->all());
    }

    public function test_no_referrer_is_direct_and_no_campaign_counts_no_campaign(): void
    {
        $this->send(['referrer' => null, 'utm' => null, 'country' => null])->assertNoContent();

        $this->assertSame(['country' => 'unknown', 'referrer' => 'direct'], $this->counted(1));
    }

    public function test_an_unlisted_campaign_is_other_and_a_bad_country_unknown(): void
    {
        $this->send(['referrer' => 'https://example.org/', 'utm' => 'my-friend', 'country' => 'XX'])->assertNoContent();

        $this->assertSame(['country' => 'unknown', 'referrer' => 'example.org', 'utm' => 'other'], $this->counted(1));
    }

    public function test_a_visit_from_the_site_itself_is_not_an_arrival(): void
    {
        $this->send(['referrer' => 'https://underplotsociety.com.br/pt-br', 'utm' => 'linkedin', 'country' => 'BR'])->assertNoContent();

        $this->assertSame(0, TrafficSource::query()->count());
        $this->assertSame(1, PageView::sole()->views);
    }

    public function test_a_view_without_arrival_counts_the_page_only(): void
    {
        $this->withToken(self::SECRET)->postJson(self::URL, ['path' => '/en'])->assertNoContent();

        $this->assertSame(0, TrafficSource::query()->count());
        $this->assertSame(1, PageView::count());
    }

    public function test_only_totals_are_stored_never_what_was_sent(): void
    {
        $this->send(['referrer' => 'https://user:pw@www.example.org:8080/secret/path?q=private#frag', 'utm' => 'x', 'country' => 'US']);

        $this->assertSame(['id', 'day', 'kind', 'value', 'count'], array_keys((array) DB::table('traffic_sources')->first()));
        $stored = DB::table('traffic_sources')->pluck('value')->implode(' ');
        foreach (['secret', 'private', 'frag', 'user', 'pw', '8080', 'www'] as $part) {
            $this->assertStringNotContainsString($part, $stored);
        }
    }

    /** @return iterable<string, array{array<string, mixed>}> */
    public static function malformed(): iterable
    {
        yield 'an unknown field' => [['path' => '/en', 'arrival' => ['referrer' => null], 'ip' => '1.2.3.4']];
        yield 'an unknown arrival field' => [['path' => '/en', 'arrival' => ['referrer' => null, 'user_agent' => 'x']]];
        yield 'arrival not an object' => [['path' => '/en', 'arrival' => 'linkedin']];
        yield 'a referrer too long' => [['path' => '/en', 'arrival' => ['referrer' => 'https://a.com/'.str_repeat('a', 2048)]]];
        yield 'a campaign too long' => [['path' => '/en', 'arrival' => ['utm' => str_repeat('a', 101)]]];
        yield 'a country too long' => [['path' => '/en', 'arrival' => ['country' => 'BRAZIL-123']]];
        yield 'a referrer not a string' => [['path' => '/en', 'arrival' => ['referrer' => ['https://a.com']]]];
    }

    /** @param  array<string, mixed>  $body */
    #[DataProvider('malformed')]
    public function test_a_malformed_body_is_a_422_with_no_body_and_counts_nothing(array $body): void
    {
        $response = $this->withToken(self::SECRET)->postJson(self::URL, $body)->assertStatus(422);

        $this->assertSame('', $response->getContent());
        $this->assertSame(0, TrafficSource::query()->count());
        $this->assertSame(0, PageView::count());
    }

    public function test_without_the_secret_it_is_a_404_before_the_body_is_read(): void
    {
        $this->postJson(self::URL, ['path' => '/en', 'unknown' => true])->assertNotFound();
        $this->withToken(self::SECRET)
            ->postJson(self::URL, ['path' => '/en', 'arrival' => ['referrer' => 'https://a.com']], ['CF-Connecting-IP' => '203.0.113.9'])
            ->assertNotFound();
        $this->assertSame(0, TrafficSource::query()->count());
    }

    /**
     * @param  array<string, string|null>  $arrival
     * @return TestResponse<Response>
     */
    private function send(array $arrival): TestResponse
    {
        return $this->withToken(self::SECRET)->postJson(self::URL, ['path' => '/pt-br', 'arrival' => $arrival]);
    }

    /** @return array<string, string> kind => value, all with this count */
    private function counted(int $count): array
    {
        $rows = TrafficSource::query()->orderBy('kind')->get();
        foreach ($rows as $row) {
            $this->assertSame($count, $row->count, $row->kind);
        }

        return $rows->pluck('value', 'kind')->all();
    }
}
