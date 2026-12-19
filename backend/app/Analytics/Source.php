<?php

namespace App\Analytics;

/**
 * Turns what a browser sent into the values counted as a visit's source. Every input
 * is untrusted: anything unexpected becomes "direct", "other" or "unknown", never
 * stored as sent. Pure functions, no state.
 */
final class Source
{
    public const DIRECT = 'direct';

    public const OTHER = 'other';

    public const UNKNOWN = 'unknown';

    private const MAX_HOST = 253;

    private const LABEL = '/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/';

    /**
     * The site the visit came from, as its bare host name ("linkedin.com"), or
     * "direct" without a usable one. Path, query, fragment, port and credentials are
     * dropped; addresses (IPv4, IPv6) and invalid names are "direct". Null when it
     * came from one of the site's own domains: not an arrival, nothing to count.
     *
     * @param  list<string>  $ownDomains
     */
    public static function referrer(?string $referrer, array $ownDomains): ?string
    {
        $referrer = trim((string) $referrer);
        if ($referrer === '' || strlen($referrer) > 2048) {
            return self::DIRECT;
        }

        $parts = parse_url($referrer);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));
        $host = (string) ($parts['host'] ?? '');
        if ($parts === false || ! in_array($scheme, ['http', 'https'], true) || $host === '') {
            return self::DIRECT;
        }

        $host = rtrim(strtolower(trim($host, '[]')), '.');
        if (filter_var($host, FILTER_VALIDATE_IP) !== false) {
            return self::DIRECT;
        }

        $ascii = idn_to_ascii($host, IDNA_DEFAULT | IDNA_NONTRANSITIONAL_TO_ASCII, INTL_IDNA_VARIANT_UTS46);
        if ($ascii === false) {
            return self::DIRECT;
        }
        $host = str_starts_with($ascii, 'www.') ? substr($ascii, 4) : $ascii;

        $labels = explode('.', $host);
        if (strlen($host) > self::MAX_HOST || count($labels) < 2) {
            return self::DIRECT;
        }
        foreach ($labels as $label) {
            if (preg_match(self::LABEL, $label) !== 1) {
                return self::DIRECT;
            }
        }

        foreach ($ownDomains as $own) {
            $own = strtolower($own);
            if ($host === $own || str_ends_with($host, '.'.$own)) {
                return null;
            }
        }

        return $host;
    }

    /**
     * A campaign source from the list, "other" for anything else, or null when the
     * link had none (nothing to count).
     *
     * @param  list<string>  $known
     */
    public static function utm(?string $utm, array $known): ?string
    {
        $utm = strtolower(trim((string) $utm));
        if ($utm === '') {
            return null;
        }
        if ($utm === 'twitter') {
            $utm = 'x';
        }

        return in_array($utm, $known, true) ? $utm : self::OTHER;
    }

    /**
     * The visitor's country as Cloudflare names it (two letters, ISO 3166-1), or
     * "unknown": missing, malformed, XX (no country) or T1 (Tor).
     */
    public static function country(?string $country): string
    {
        $country = strtoupper(trim((string) $country));

        return preg_match('/^[A-Z]{2}$/', $country) === 1 && $country !== 'XX' ? $country : self::UNKNOWN;
    }
}
