<?php

namespace App\Services;

use GuzzleHttp\Client;
use GuzzleHttp\Exception\GuzzleException;
use Psr\Http\Message\ResponseInterface;

class CurlRequestServices
{
    protected Client $client;

    public function __construct()
    {
        $this->client = new Client([
            'timeout' => config('services.external_backend.timeout', 60),
        ]);
    }

    public function getRequest(string $url, array $params = []): mixed
    {
        try {
            $response = $this->client->request('GET', $this->resolveUrl($url), [
                'query' => $params,
                'headers' => $this->defaultHeaders(),
                'verify' => config('services.external_backend.verify_ssl', false),
            ]);

            return $this->decodeResponse($response);
        } catch (GuzzleException $e) {
            return $e->getMessage();
        }
    }

    public function postRequest(string $url, array $data = [], bool $isRaw = false, ?array $headers = null): mixed
    {
        try {
            $options = [
                $isRaw ? 'json' : 'form_params' => $data,
                'headers' => array_merge($this->defaultHeaders(), $headers ?? []),
                'verify' => config('services.external_backend.verify_ssl', false),
            ];

            $response = $this->client->request('POST', $this->resolveUrl($url), $options);

            return $this->decodeResponse($response);
        } catch (GuzzleException $e) {
            if ($e->getCode() === 401) {
                return [
                    'status' => 401,
                    'message' => 'Unauthorized access',
                ];
            }

            return [
                'status' => $e->getCode(),
                'message' => $e->getMessage(),
            ];
        }
    }

    protected function defaultHeaders(): array
    {
        $headers = [
            'Accept' => 'application/json',
        ];

        if (config('services.external_backend.api_key')) {
            $headers['x-api-key'] = config('services.external_backend.api_key');
        }

        return $headers;
    }

    protected function resolveUrl(string $url): string
    {
        if (str_starts_with($url, 'http://') || str_starts_with($url, 'https://')) {
            return $url;
        }

        $baseUrl = rtrim((string) config('services.external_backend.base_url', ''), '/');
        $path = ltrim($url, '/');

        return $baseUrl ? "{$baseUrl}/{$path}" : $url;
    }

    protected function decodeResponse(ResponseInterface $response): mixed
    {
        $response->getBody()->rewind();
        $content = $response->getBody()->getContents();
        $decoded = json_decode($content, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $content;
    }
}
