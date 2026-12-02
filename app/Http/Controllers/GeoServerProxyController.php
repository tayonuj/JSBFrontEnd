<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Response;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

class GeoServerProxyController extends Controller
{
    private const LAYER_ENDPOINTS = [
        'UNDP:JSBALL' => 'https://geoserver.gsentry.lk/geoserver/UNDP/wfs',
        'UNDP:JSB2' => 'https://geoserver.gsentry.lk/geoserver/UNDP/wfs',
        'UNDP:jsb3' => 'https://geoserver.gsentry.lk/geoserver/UNDP/wfs',
        'UNDP:JSB4' => 'https://geoserver.gsentry.lk/geoserver/UNDP/wfs',
        'AdminBoundaries:Districts' => 'https://geoserver.gsentry.lk/geoserver/AdminBoundaries/wfs',
        'AdminBoundaries:DSD_NORMAL' => 'https://geoserver.gsentry.lk/geoserver/AdminBoundaries/wfs',
    ];

    public function wfs(Request $request): Response
    {
        $typeName = (string) $request->query('typeName', '');
        $endpoint = self::LAYER_ENDPOINTS[$typeName] ?? null;

        if (! $endpoint) {
            return response([
                'message' => 'The requested GeoServer layer is not allowed.',
            ], 422);
        }

        try {
            $remoteResponse = Http::acceptJson()
                ->timeout(90)
                ->withoutVerifying()
                ->get($endpoint, $request->query());
        } catch (ConnectionException $exception) {
            report($exception);

            return response([
                'message' => 'Unable to connect to GeoServer.',
            ], 502);
        }

        return response($remoteResponse->body(), $remoteResponse->status())
            ->header('Content-Type', $remoteResponse->header('Content-Type') ?: 'application/json');
    }
}
