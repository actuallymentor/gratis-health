import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { use_provider } from './use_provider.js'
import { use_provider_store } from '../stores/provider_store.js'


beforeEach( () => {
    use_provider_store.setState( { providers: {} } )
} )


describe( `use_provider`, () => {

    it( `returns expected shape`, () => {

        const { result } = renderHook( () => use_provider( `oura` ) )

        expect( result.current ).toHaveProperty( `is_connected` )
        expect( result.current ).toHaveProperty( `is_expiring_soon` )
        expect( result.current ).toHaveProperty( `token` )
        expect( result.current ).toHaveProperty( `connect` )
        expect( result.current ).toHaveProperty( `disconnect` )

    } )

    it( `reports not connected for unknown provider`, () => {

        const { result } = renderHook( () => use_provider( `oura` ) )

        expect( result.current.is_connected ).toBe( false )
        expect( result.current.is_expiring_soon ).toBe( false )
        expect( result.current.token ).toBeNull()

    } )

    it( `reports connected after connect_provider`, () => {

        const { result } = renderHook( () => use_provider( `oura` ) )

        act( () => {
            result.current.connect( `oura`, {
                access_token: `tok_123`,
                expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        expect( result.current.is_connected ).toBe( true )
        expect( result.current.token ).toBe( `tok_123` )

    } )

    it( `reports not connected after disconnect`, () => {

        const { result } = renderHook( () => use_provider( `oura` ) )

        act( () => {
            result.current.connect( `oura`, {
                access_token: `tok_123`,
                expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        expect( result.current.is_connected ).toBe( true )

        act( () => {
            result.current.disconnect( `oura` )
        } )

        expect( result.current.is_connected ).toBe( false )
        expect( result.current.token ).toBeNull()

    } )

    it( `reports expiring_soon when token nears expiry`, () => {

        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `tok_123`,
                expires_at: Date.now() + 2 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_provider( `oura` ) )

        expect( result.current.is_connected ).toBe( true )
        expect( result.current.is_expiring_soon ).toBe( true )

    } )

    it( `reports not expiring when token has ample time`, () => {

        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `tok_123`,
                expires_at: Date.now() + 20 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_provider( `oura` ) )

        expect( result.current.is_connected ).toBe( true )
        expect( result.current.is_expiring_soon ).toBe( false )

    } )

    it( `returns null token when provider token is expired`, () => {

        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `tok_123`,
                expires_at: Date.now() - 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_provider( `oura` ) )

        // Connected is true (connected flag set), but token is null (expired)
        expect( result.current.is_connected ).toBe( true )
        expect( result.current.token ).toBeNull()

    } )

    it( `isolates providers — one provider does not affect another`, () => {

        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `tok_oura`,
                expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result: oura } = renderHook( () => use_provider( `oura` ) )
        const { result: garmin } = renderHook( () => use_provider( `garmin` ) )

        expect( oura.current.is_connected ).toBe( true )
        expect( garmin.current.is_connected ).toBe( false )

    } )

} )
