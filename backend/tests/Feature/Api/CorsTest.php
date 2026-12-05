<?php

namespace Tests\Feature\Api;

use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

/** Which cross-origin requests a browser may make (config/cors.php). */
class CorsTest extends TestCase
{
    use RefreshDatabase;

    private const ORIGIN = 'https://another-site.example';

    public function test_any_site_may_read_the_public_api_without_credentials(): void
    {
        $this->getJson('/api/v1/en/areas', ['Origin' => self::ORIGIN])
            ->assertOk()
            ->assertHeader('Access-Control-Allow-Origin', '*')
            ->assertHeaderMissing('Access-Control-Allow-Credentials');
    }

    public function test_a_preflight_offers_only_reading(): void
    {
        $response = $this->options('/api/v1/en/articles', [], [
            'Origin' => self::ORIGIN,
            'Access-Control-Request-Method' => 'DELETE',
        ]);

        $methods = (string) $response->headers->get('Access-Control-Allow-Methods');
        $this->assertStringNotContainsString('DELETE', $methods);
        $this->assertSame(['GET', 'HEAD'], array_map('trim', explode(',', $methods)));
    }

    /** @return array<string, array{string}> */
    public static function closedPaths(): array
    {
        return [
            'internal page views' => ['/api/internal/page-views'],
            'admin panel' => ['/admin/login'],
        ];
    }

    #[DataProvider('closedPaths')]
    public function test_other_paths_do_not_answer_cross_origin_requests(string $path): void
    {
        $response = $this->options($path, [], [
            'Origin' => self::ORIGIN,
            'Access-Control-Request-Method' => 'POST',
        ]);

        $response->assertHeaderMissing('Access-Control-Allow-Origin');
        $response->assertHeaderMissing('Access-Control-Allow-Methods');
    }
}
