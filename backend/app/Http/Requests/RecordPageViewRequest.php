<?php

namespace App\Http\Requests;

use App\Http\Middleware\ResolveClientIp;
use App\Models\PageView;
use Closure;
use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

/**
 * A page view sent by the site's own server: the page, and for an arrival from
 * outside the site, where it came from. Anyone else gets a 404 before anything is
 * read; a malformed body a 422 with no body (nothing sent is echoed back).
 */
class RecordPageViewRequest extends FormRequest
{
    private const FIELDS = ['path', 'arrival'];

    public function authorize(): bool
    {
        $secret = (string) config('services.site.revalidate_secret');
        if (strlen($secret) < 32 || ! hash_equals($secret, (string) $this->bearerToken())) {
            return false;
        }

        // Cloudflare adds CF-Connecting-IP to every request it forwards, so a request
        // that carries it came from the internet, whatever the proxy configuration.
        // Checked on its own so that a server set up without CLIENT_IP_HEADER still
        // refuses it (fails closed), as the site's own internal endpoints do.
        if ($this->headers->has('CF-Connecting-IP')) {
            return false;
        }

        // With the proxy header configured, a request without it came from inside.
        return config('api.client_ip_header') === null || ResolveClientIp::isInternal($this);
    }

    protected function failedAuthorization(): void
    {
        throw new NotFoundHttpException;
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'path' => ['required', 'string', function (string $attribute, mixed $value, Closure $fail) {
                if (! is_string($value) || ! PageView::isCountable($value)) {
                    $fail('Not a page of the site.');
                }
            }],
            'arrival' => ['sometimes', 'array:referrer,utm,country'],
            'arrival.referrer' => ['nullable', 'string', 'max:2048'],
            'arrival.utm' => ['nullable', 'string', 'max:100'],
            'arrival.country' => ['nullable', 'string', 'max:8'],
        ];
    }

    /** @return list<Closure> */
    public function after(): array
    {
        return [
            function (Validator $validator) {
                if (array_diff(array_keys($this->all()), self::FIELDS) !== []) {
                    $validator->errors()->add('body', 'Unknown fields.');
                }
            },
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        throw new HttpResponseException(response()->noContent(422));
    }
}
