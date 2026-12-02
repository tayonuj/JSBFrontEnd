<?php

namespace App\Http\Controllers;

use App\Services\CurlRequestServices;
use Illuminate\Http\JsonResponse;

class JSB5BeneficiaryController extends Controller
{
    private const AUTH_URL = 'https://services.gsentry.info/api/v1/auth/login';
    private const READ_DATA_URL = 'https://services.gsentry.info/api/v1/general-queries/readData';
    private const USERNAME = 'gsentry';
    private const PASSWORD = 'Gsentry@2027';
    private const COLLECTION = 'jsb5_beneficiaries';

    public function __construct(
        protected CurlRequestServices $curlRequestService,
    ) {
    }

    public function index(): JsonResponse
    {
        $token = $this->authenticate();

        if (! $token) {
            return response()->json([
                'message' => 'Unable to authenticate with the JSB5 upstream service.',
            ], 502);
        }

        $response = $this->curlRequestService->postRequest(
            self::READ_DATA_URL,
            ['collection' => self::COLLECTION],
            true,
            $this->buildHeaders($token, 'JSB5 Beneficiaries Read Data')
        );

        if (is_array($response) && (($response['status'] ?? 200) >= 400)) {
            return response()->json([
                'message' => $response['message'] ?? 'Unable to fetch JSB5 beneficiaries.',
                'upstream' => $response,
            ], 502);
        }

        return response()->json([
            'data' => $this->extractRecords($response),
            'meta' => [
                'collection' => self::COLLECTION,
                'count' => count($this->extractRecords($response)),
            ],
        ]);
    }

    private function authenticate(): ?string
    {
        $response = $this->curlRequestService->postRequest(
            self::AUTH_URL,
            [
                'username' => self::USERNAME,
                'password' => self::PASSWORD,
            ],
            true,
            $this->buildHeaders(null, 'JSB5 Beneficiaries Login')
        );

        if (! is_array($response)) {
            return null;
        }

        return $this->extractToken($response);
    }

    private function buildHeaders(?string $token, string $functionName): array
    {
        $headers = [
            'Accept' => 'application/json',
            'Content-Type' => 'application/json',
            'x-api-key' => 'logifortech',
            'Function-Name' => $functionName,
            'Project-ID' => 'jsbadmin',
        ];

        if ($token) {
            $headers['Authorization'] = 'Bearer '.$token;
        }

        return $headers;
    }

    private function extractToken(array $response): ?string
    {
        $candidates = [
            data_get($response, 'token'),
            data_get($response, 'access_token'),
            data_get($response, 'data.token'),
            data_get($response, 'data.access_token'),
            data_get($response, 'user.token'),
            data_get($response, 'user.access_token'),
        ];

        foreach ($candidates as $candidate) {
            if (is_string($candidate) && $candidate !== '') {
                return $candidate;
            }
        }

        return null;
    }

    private function extractRecords(mixed $response): array
    {
        if (! is_array($response)) {
            return [];
        }

        $records = data_get($response, 'data', $response);

        return is_array($records) ? array_values($records) : [];
    }
}
