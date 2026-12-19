<?php

namespace Tests\Unit;

use App\Analytics\Source;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class TrafficSourceTest extends TestCase
{
    private const OWN = ['underplotsociety.com.br'];

    /** @return array<string, array{?string, ?string}> */
    public static function referrers(): array
    {
        return [
            'a valid domain' => ['https://linkedin.com/', 'linkedin.com'],
            'with www' => ['https://www.linkedin.com/feed', 'linkedin.com'],
            'upper case' => ['HTTPS://WWW.LinkedIn.COM/', 'linkedin.com'],
            'path, query and fragment' => ['https://news.ycombinator.com/item?id=1&utm_source=x#top', 'news.ycombinator.com'],
            'a port' => ['http://example.org:8080/a', 'example.org'],
            'credentials' => ['https://user:secret@example.org/', 'example.org'],
            'plain http' => ['http://example.org', 'example.org'],
            'a trailing dot' => ['https://example.org./', 'example.org'],
            'javascript:' => ['javascript:alert(1)', 'direct'],
            'data:' => ['data:text/html,<b>x</b>', 'direct'],
            'ftp:' => ['ftp://example.org/file', 'direct'],
            'empty' => ['', 'direct'],
            'missing' => [null, 'direct'],
            'malformed' => ['https://', 'direct'],
            'not a URL' => ['linkedin', 'direct'],
            'no dot' => ['http://localhost:3000/', 'direct'],
            'a bad label' => ['https://-bad-.example.org/', 'direct'],
            'a label of 64 characters' => ['https://'.str_repeat('a', 64).'.com/', 'direct'],
            'a host over 253 characters' => ['https://'.implode('.', array_fill(0, 64, 'abc')).'.com/', 'direct'],
            'an address over 2048 characters' => ['https://example.org/'.str_repeat('a', 2050), 'direct'],
            'IPv4' => ['http://192.168.0.1/', 'direct'],
            'IPv6' => ['http://[2001:db8::1]:8080/', 'direct'],
            'an internationalised domain' => ['https://www.Bücher.de/', 'xn--bcher-kva.de'],
            'punycode already' => ['https://xn--bcher-kva.de/', 'xn--bcher-kva.de'],
            'the site itself' => ['https://underplotsociety.com.br/pt-br', null],
            'a subdomain of the site' => ['https://staging.underplotsociety.com.br/', null],
            'a look-alike of the site' => ['https://notunderplotsociety.com.br/', 'notunderplotsociety.com.br'],
            'the site inside a longer name' => ['https://underplotsociety.com.br.evil.com/', 'underplotsociety.com.br.evil.com'],
        ];
    }

    #[DataProvider('referrers')]
    public function test_a_referrer_becomes_its_bare_host(?string $referrer, ?string $expected): void
    {
        $this->assertSame($expected, Source::referrer($referrer, self::OWN));
    }

    /** @return array<string, array{?string, ?string}> */
    public static function campaigns(): array
    {
        return [
            'listed' => ['linkedin', 'linkedin'],
            'any case' => [' LinkedIn ', 'linkedin'],
            'twitter is x' => ['twitter', 'x'],
            'not listed' => ['newsletter-friend', 'other'],
            'markup' => ['<script>', 'other'],
            'empty' => ['', null],
            'missing' => [null, null],
        ];
    }

    #[DataProvider('campaigns')]
    public function test_a_campaign_source_comes_from_the_list(?string $utm, ?string $expected): void
    {
        $this->assertSame($expected, Source::utm($utm, ['linkedin', 'x', 'youtube']));
    }

    /** @return array<string, array{?string, string}> */
    public static function countries(): array
    {
        return [
            'a country' => ['BR', 'BR'],
            'lower case' => ['us', 'US'],
            'no country' => ['XX', 'unknown'],
            'Tor' => ['T1', 'unknown'],
            'missing' => [null, 'unknown'],
            'empty' => ['', 'unknown'],
            'too long' => ['BRA', 'unknown'],
            'markup' => ['<b>', 'unknown'],
        ];
    }

    #[DataProvider('countries')]
    public function test_a_country_is_two_letters_or_unknown(?string $country, string $expected): void
    {
        $this->assertSame($expected, Source::country($country));
    }
}
