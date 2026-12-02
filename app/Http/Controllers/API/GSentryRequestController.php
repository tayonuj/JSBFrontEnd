<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\CurlRequestServices;
use App\Services\JobRealtimeUpdateBroadcaster;
use App\Services\LiveLocationRequestBroadcaster;
use App\Services\PushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class GSentryRequestController extends Controller
{
    public function __construct(
        protected CurlRequestServices $curlRequestService,
        protected JobRealtimeUpdateBroadcaster $jobRealtimeUpdates,
        protected LiveLocationRequestBroadcaster $liveLocationRequests,
        protected PushNotificationService $pushNotificationService,
    ) {
        ini_set('memory_limit', '-1');
        ini_set('max_execution_time', '900');
    }

    public function get(Request $request): JsonResponse
    {
        $url = (string) $request->input('url', '');
        $data = $this->decodePayload($request->input('data', []));

        $rtnData = $this->curlRequestService->getRequest($url, is_array($data) ? $data : []);

        return response()->json(['data' => $rtnData]);
    }

    public function post(Request $request): JsonResponse
    {
        $url = (string) $request->input('url', '');
        $data = $this->decodePayload($request->input('data', []));
        $header = $this->decodeHeaders($request->input('headers'), $request);
        $isRaw = filter_var($request->input('is_raw', false), FILTER_VALIDATE_BOOLEAN);

        if ($header instanceof JsonResponse) {
            return $header;
        }

        $rtnData = $this->curlRequestService->postRequest(
            $url,
            is_array($data) ? $data : [],
            $isRaw,
            $header,
        );

        if (isset($rtnData['status']) && $rtnData['status'] === 401) {
            return response()->json(['message' => $rtnData['message']], 401);
        }

        $this->jobRealtimeUpdates->publishFromRequest($request, $rtnData);

        $this->triggerPushNotifications($request, $rtnData);

        return response()->json($rtnData);
    }

    public function streamJobUpdates(Request $request): StreamedResponse
    {
        $lastEventId = (string) $request->header('Last-Event-ID', $request->query('last_event_id', ''));

        return response()->stream(function () use ($lastEventId): void {
            $currentEventId = $lastEventId;
            $startedAt = time();

            while (time() - $startedAt < 55) {
                $event = $this->jobRealtimeUpdates->latest();

                if ($event && ($event['id'] ?? null) !== $currentEventId) {
                    $currentEventId = (string) $event['id'];

                    echo "id: {$currentEventId}\n";
                    echo 'event: jobs.updated'."\n";
                    echo 'data: '.json_encode($event)."\n\n";
                } else {
                    echo ": heartbeat\n\n";
                }

                if (ob_get_level() > 0) {
                    ob_flush();
                }

                flush();
                sleep(2);
            }
        }, 200, [
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'Content-Type' => 'text/event-stream',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function requestLiveLocation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'requestId' => ['required', 'string', 'max:191'],
            'targetUserId' => ['nullable', 'string', 'max:191'],
            'targetUserEmail' => ['nullable', 'string', 'max:191'],
            'targetUserName' => ['nullable', 'string', 'max:191'],
        ]);

        $payload = [
            'requestId' => $validated['requestId'],
            'requestType' => 'current_location',
            'requestedAt' => now()->toIso8601String(),
            'requestedBy' => (string) ($request->header('User-Email') ?: $request->user()?->email ?: ''),
            'requestedByUserId' => (string) ($request->header('User-Email') ?: $request->user()?->email ?: ''),
            'targetUserId' => (string) ($validated['targetUserId'] ?? ''),
            'targetUserEmail' => (string) ($validated['targetUserEmail'] ?? ''),
            'targetUserName' => (string) ($validated['targetUserName'] ?? ''),
            'source' => 'web_admin',
        ];

        try {
            $this->liveLocationRequests->dispatch($payload);
        } catch (\RuntimeException $exception) {
            return response()->json([
                'message' => $exception->getMessage() ?: 'Unable to request live location.',
            ], 503);
        }

        return response()->json([
            'message' => 'Live location request queued.',
            'requestId' => $validated['requestId'],
        ]);
    }

    private function triggerPushNotifications(Request $request, mixed $response): void
    {
        if (!is_array($response) || ($response['status'] ?? 200) >= 400) {
            return;
        }

        $data = $this->decodePayload($request->input('data', []));
        $collection = \Illuminate\Support\Str::lower((string) data_get($data, 'collection'));
        $url = (string) $request->input('url', '');
        $record = $this->decodePayload(data_get($data, 'data', []));
        
        if ($collection === 'jobs' && \Illuminate\Support\Str::contains($url, 'addData')) {
            $this->pushNotificationService->sendToTopic(
                'role_super_admin',
                'New Spraying',
                $this->buildJobNotificationBody($record),
                $this->buildJobNotificationData($record)
            );
        }

        if ($collection === 'payment_settlements' && (\Illuminate\Support\Str::contains($url, 'addData') || \Illuminate\Support\Str::contains($url, 'updateData'))) {
            $this->pushNotificationService->sendToTopic(
                'admin_alerts',
                'Payment Settled',
                'A payment settlement has been processed.'
            );
        }
    }

    private function buildJobNotificationBody(mixed $record): string
    {
        $acres = $this->resolveJobAcres($record);
        $amount = $this->resolveJobEarnedAmount($record);

        return sprintf(
            "You've Earned %s for acres %s",
            $this->formatCurrencyAmount($amount),
            $this->formatAcres($acres),
        );
    }

    private function resolveJobAcres(mixed $record): float
    {
        return (float) (
            data_get($record, 'finalisedArea')
            ?? data_get($record, 'manualAreaOverride')
            ?? data_get($record, 'calculatedArea.areaAcres')
            ?? data_get($record, 'requestedArea.areaAcres')
            ?? data_get($record, 'calculatedArea')
            ?? data_get($record, 'area')
            ?? 0
        );
    }

    private function resolveJobEarnedAmount(mixed $record): float
    {
        return (float) (
            data_get($record, 'netAmount')
            ?? data_get($record, 'payments.netAmount')
            ?? data_get($record, 'paymentAmount')
            ?? data_get($record, 'payments.paymentAmount')
            ?? data_get($record, 'pricePackage.price')
            ?? 0
        );
    }

    private function formatCurrencyAmount(float $amount): string
    {
        return 'Rs. '.number_format($amount, 2, '.', ',');
    }

    private function formatAcres(float $acres): string
    {
        $formatted = number_format($acres, 2, '.', ',');
        $trimmed = rtrim(rtrim($formatted, '0'), '.');

        return $trimmed === '' ? '0' : $trimmed;
    }

    private function buildJobNotificationData(mixed $record): array
    {
        if (! is_array($record)) {
            return [];
        }

        return array_filter([
            'type' => 'job_created',
            'jobId' => (string) data_get($record, 'id', ''),
            'title' => (string) data_get($record, 'title', ''),
            'farmerName' => (string) data_get($record, 'farmerName', ''),
            'scheduledDate' => (string) data_get($record, 'scheduledDate', ''),
            'operatorName' => (string) data_get($record, 'operatorName', ''),
        ], static fn ($value) => $value !== '');
    }

    protected function decodePayload(mixed $payload): mixed
    {
        if (! is_string($payload)) {
            return $payload;
        }

        $decoded = json_decode($payload, true);

        return json_last_error() === JSON_ERROR_NONE ? $decoded : $payload;
    }

    protected function decodeHeaders(mixed $headers, ?Request $request = null): array|JsonResponse|null
    {
        if (! $headers) {
            return null;
        }

        $decodedHeaders = is_string($headers) ? json_decode($headers, true) : $headers;

        if (json_last_error() !== JSON_ERROR_NONE && is_string($headers)) {
            return response()->json(['message' => 'Invalid headers format'], 400);
        }

        if (! is_array($decodedHeaders)) {
            return null;
        }

        if (! empty($decodedHeaders['Authorization'])) {
            $decodedHeaders['Authorization'] = str_replace('"', '', (string) $decodedHeaders['Authorization']);
        }

        if ($request) {
            $decodedHeaders['Agent'] = (string) $request->header('User-Agent', '');
            $decodedHeaders['Clientip'] = (string) $request->ip();
        }

        return $decodedHeaders;
    }
}
