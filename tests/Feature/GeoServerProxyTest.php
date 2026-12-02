<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeoServerProxyTest extends TestCase
{
    public function test_it_proxies_an_allowed_wfs_layer(): void
    {
        Http::fake([
            'https://geoserver.gsentry.lk/geoserver/UNDP/wfs*' => Http::response([
                'type' => 'FeatureCollection',
                'features' => [],
            ]),
        ]);

        $response = $this->getJson('/api/v1/geoserver/wfs?service=WFS&request=GetFeature&typeName=UNDP%3AJSB2');

        $response
            ->assertOk()
            ->assertJsonPath('type', 'FeatureCollection');

        Http::assertSent(fn ($request) =>
            $request->url() === 'https://geoserver.gsentry.lk/geoserver/UNDP/wfs?service=WFS&request=GetFeature&typeName=UNDP%3AJSB2'
        );
    }

    public function test_it_rejects_an_unapproved_layer(): void
    {
        Http::fake();

        $this->getJson('/api/v1/geoserver/wfs?typeName=Other%3ASecrets')
            ->assertStatus(422);

        Http::assertNothingSent();
    }
}
