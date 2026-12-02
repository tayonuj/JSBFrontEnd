<?php

namespace App\Http\Controllers\API;

use App\Http\Controllers\Controller;
use App\Services\PushNotificationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PushNotificationController extends Controller
{
    public function __construct(
        protected PushNotificationService $pushNotificationService,
    ) {
    }

    public function sendManualNotification(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'target_type' => 'required|string|in:all,role,specific',
            'role' => 'required_if:target_type,role|string|nullable',
            'email' => 'required_if:target_type,specific|email|nullable',
            'title' => 'required|string|max:150',
            'body' => 'required|string',
        ]);

        $topic = $this->resolveTopic($validated);

        if (!$topic) {
            return response()->json(['message' => 'Unable to resolve target topic.'], 400);
        }

        $this->pushNotificationService->sendToTopic(
            $topic,
            $validated['title'],
            $validated['body']
        );

        return response()->json([
            'message' => 'Push notification sent successfully.',
            'topic' => $topic,
        ]);
    }

    private function resolveTopic(array $data): ?string
    {
        if ($data['target_type'] === 'all') {
            return 'all_users';
        }

        if ($data['target_type'] === 'role' && !empty($data['role'])) {
            $roleStr = strtolower(str_replace(' ', '_', $data['role']));
            return "role_{$roleStr}";
        }

        if ($data['target_type'] === 'specific' && !empty($data['email'])) {
            // Safe email format: user_test_example_com
            $safeEmail = preg_replace('/[^a-zA-Z0-9]/', '_', $data['email']);
            return "user_{$safeEmail}";
        }

        return null;
    }
}
