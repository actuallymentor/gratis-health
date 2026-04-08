import { describe, it, expect, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { use_providers } from './use_providers.js'
import { use_provider_store } from '../stores/provider_store.js'


beforeEach( () => {
    // Reset store state
    use_provider_store.setState( { providers: {} } )
} )


describe( `use_providers`, () => {

    it( `returns all registered providers`, () => {

        const { result } = renderHook( () => use_providers() )

        // At least Oura should be in the registry
        expect( result.current.length ).toBeGreaterThan( 0 )
        expect( result.current[ 0 ] ).toHaveProperty( `id` )
        expect( result.current[ 0 ] ).toHaveProperty( `name` )

    } )

    it( `includes oura provider with correct id`, () => {

        const { result } = renderHook( () => use_providers() )
        const oura = result.current.find( p => p.id === `oura` )

        expect( oura ).toBeDefined()
        expect( oura.name ).toBe( `Oura Ring` )

    } )

    it( `marks provider as not connected by default`, () => {

        const { result } = renderHook( () => use_providers() )
        const oura = result.current.find( p => p.id === `oura` )

        expect( oura.connected ).toBe( false )
        expect( oura.expiring ).toBe( false )

    } )

    it( `marks provider as connected after connect_provider`, () => {

        const { result } = renderHook( () => use_providers() )

        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `test_token`,
                expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const oura = result.current.find( p => p.id === `oura` )
        expect( oura.connected ).toBe( true )

    } )

    it( `marks provider as expiring when token nears expiry`, () => {

        // Connect with token expiring in 2 days (< 3 day threshold)
        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `test_token`,
                expires_at: Date.now() + 2 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_providers() )
        const oura = result.current.find( p => p.id === `oura` )

        expect( oura.connected ).toBe( true )
        expect( oura.expiring ).toBe( true )

    } )

    it( `marks provider as not expiring when token has time`, () => {

        // Connect with token expiring in 20 days
        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `test_token`,
                expires_at: Date.now() + 20 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_providers() )
        const oura = result.current.find( p => p.id === `oura` )

        expect( oura.connected ).toBe( true )
        expect( oura.expiring ).toBe( false )

    } )

    it( `updates when provider is disconnected`, () => {

        // Connect then disconnect
        act( () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `test_token`,
                expires_at: Date.now() + 30 * 24 * 60 * 60 * 1000,
                scopes: [ `daily` ],
            } )
        } )

        const { result } = renderHook( () => use_providers() )
        expect( result.current.find( p => p.id === `oura` ).connected ).toBe( true )

        act( () => {
            use_provider_store.getState().disconnect_provider( `oura` )
        } )

        expect( result.current.find( p => p.id === `oura` ).connected ).toBe( false )

    } )

} )
