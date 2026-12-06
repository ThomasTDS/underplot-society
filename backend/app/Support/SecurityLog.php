<?php

namespace App\Support;

use Illuminate\Support\Facades\Log;

/**
 * Security events, written to the log as warnings with a "security_event" field.
 * The servers' alert script (deploy/monitoring/security_alerts.py) reads them from
 * the container's log and emails the maintainer.
 *
 * No personal data: no email address, no IP address. An account is named by the
 * start of a hash of its email, enough to tell one account from another.
 */
class SecurityLog
{
    public const ADMIN_LOGIN_LOCKED = 'admin_login_locked';

    public const ADMIN_LOGIN_THROTTLED = 'admin_login_throttled';

    public const BURST_4XX = 'burst_4xx';

    public const BURST_429 = 'burst_429';

    /**
     * @param  array<string, scalar>  $context
     */
    public static function event(string $event, array $context = []): void
    {
        Log::warning("Security event: {$event}", ['security_event' => $event, ...$context]);
    }

    public static function account(string $email): string
    {
        return substr(hash('sha256', strtolower(trim($email))), 0, 12);
    }
}
