import { describe, it, expect } from 'vitest'
import { get_provider, get_all_providers, get_all_metrics } from './registry.js'

describe( `provider registry`, () => {

    describe( `get_all_providers`, () => {

        it( `returns an array of providers`, () => {
            const providers = get_all_providers()
            expect( Array.isArray( providers ) ).toBe( true )
            expect( providers.length ).toBeGreaterThan( 0 )
        } )

        it( `includes the Oura provider`, () => {
            const providers = get_all_providers()
            const oura = providers.find( p => p.id === `oura` )
            expect( oura ).toBeDefined()
            expect( oura.name ).toBe( `Oura Ring` )
        } )

    } )

    describe( `get_provider`, () => {

        it( `returns the Oura provider by ID`, () => {
            const oura = get_provider( `oura` )
            expect( oura ).toBeDefined()
            expect( oura.id ).toBe( `oura` )
            expect( oura.name ).toBe( `Oura Ring` )
        } )

        it( `returns undefined for unknown provider`, () => {
            expect( get_provider( `unknown` ) ).toBeUndefined()
        } )

    } )

    describe( `get_all_metrics`, () => {

        it( `returns a flat array of metrics with provider info`, () => {
            const metrics = get_all_metrics()
            expect( Array.isArray( metrics ) ).toBe( true )
            expect( metrics.length ).toBeGreaterThan( 0 )

            // Every metric should have provider_id, provider_name, and provider_icon
            metrics.forEach( m => {
                expect( m ).toHaveProperty( `id` )
                expect( m ).toHaveProperty( `label` )
                expect( m ).toHaveProperty( `unit` )
                expect( m ).toHaveProperty( `provider_id` )
                expect( m ).toHaveProperty( `provider_name` )
                expect( m ).toHaveProperty( `provider_icon` )
            } )
        } )

        it( `includes all 7 Oura metrics`, () => {
            const metrics = get_all_metrics()
            const oura_metrics = metrics.filter( m => m.provider_id === `oura` )
            expect( oura_metrics ).toHaveLength( 7 )

            const ids = oura_metrics.map( m => m.id )
            expect( ids ).toContain( `heart_rate` )
            expect( ids ).toContain( `hrv` )
            expect( ids ).toContain( `readiness` )
            expect( ids ).toContain( `sleep_score` )
            expect( ids ).toContain( `resting_hr` )
            expect( ids ).toContain( `spo2` )
            expect( ids ).toContain( `body_temp_dev` )
        } )

    } )

    describe( `Oura provider interface`, () => {

        it( `exports all required interface fields`, () => {
            const oura = get_provider( `oura` )

            expect( oura ).toHaveProperty( `id` )
            expect( oura ).toHaveProperty( `name` )
            expect( oura ).toHaveProperty( `icon` )
            expect( oura ).toHaveProperty( `metrics` )
            expect( oura ).toHaveProperty( `oauth` )
            expect( oura ).toHaveProperty( `fetch_metric` )
            expect( oura ).toHaveProperty( `validate_token` )
        } )

        it( `has a valid SVG icon string`, () => {
            const oura = get_provider( `oura` )
            expect( typeof oura.icon ).toBe( `string` )
            expect( oura.icon ).toContain( `<svg` )
            expect( oura.icon ).toContain( `</svg>` )
        } )

        it( `has valid OAuth config`, () => {
            const oura = get_provider( `oura` )
            expect( oura.oauth.authorize_url ).toContain( `ouraring.com` )
            expect( oura.oauth.response_type ).toBe( `token` )
            expect( oura.oauth.scopes ).toContain( `daily` )
            expect( oura.oauth.scopes ).toContain( `heartrate` )
        } )

        it( `has fetch_metric and validate_token as functions`, () => {
            const oura = get_provider( `oura` )
            expect( typeof oura.fetch_metric ).toBe( `function` )
            expect( typeof oura.validate_token ).toBe( `function` )
        } )

    } )

} )
