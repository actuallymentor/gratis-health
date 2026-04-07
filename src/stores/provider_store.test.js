import { describe, it, expect, beforeEach } from 'vitest'
import { use_provider_store } from './provider_store.js'
import { get_local } from '../modules/storage/local_storage.js'

describe( `provider_store`, () => {

    beforeEach( () => {
        localStorage.clear()
        use_provider_store.setState( { providers: {} } )
    } )

    describe( `load_providers`, () => {

        it( `loads empty object when no stored providers`, () => {
            use_provider_store.getState().load_providers()
            expect( use_provider_store.getState().providers ).toEqual( {} )
        } )

        it( `loads providers from localStorage`, () => {
            const stored = { oura: { access_token: `abc`, expires_at: Date.now() + 86400000, connected: true } }
            localStorage.setItem( `ghm_providers`, JSON.stringify( stored ) )

            use_provider_store.getState().load_providers()
            expect( use_provider_store.getState().providers.oura.access_token ).toBe( `abc` )
        } )

    } )

    describe( `connect_provider`, () => {

        it( `stores provider with connected flag`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token123`,
                expires_at: Date.now() + 86400000,
                scopes: [ `daily` ],
            } )

            const { providers } = use_provider_store.getState()
            expect( providers.oura.access_token ).toBe( `token123` )
            expect( providers.oura.connected ).toBe( true )
        } )

        it( `persists to localStorage`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token123`,
                expires_at: Date.now() + 86400000,
                scopes: [ `daily` ],
            } )

            const stored = get_local( `providers` )
            expect( stored.oura.access_token ).toBe( `token123` )
        } )

    } )

    describe( `disconnect_provider`, () => {

        it( `removes the provider`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token123`,
                expires_at: Date.now() + 86400000,
                scopes: [],
            } )

            use_provider_store.getState().disconnect_provider( `oura` )
            expect( use_provider_store.getState().providers.oura ).toBeUndefined()
        } )

    } )

    describe( `is_connected`, () => {

        it( `returns false for unknown provider`, () => {
            expect( use_provider_store.getState().is_connected( `unknown` ) ).toBe( false )
        } )

        it( `returns true for connected provider`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() + 86400000,
                scopes: [],
            } )
            expect( use_provider_store.getState().is_connected( `oura` ) ).toBe( true )
        } )

        it( `returns true even if token is expired (connected flag stays)`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() - 1000, // Already expired
                scopes: [],
            } )
            expect( use_provider_store.getState().is_connected( `oura` ) ).toBe( true )
        } )

    } )

    describe( `is_expired`, () => {

        it( `returns false for unknown provider`, () => {
            expect( use_provider_store.getState().is_expired( `unknown` ) ).toBe( false )
        } )

        it( `returns false for valid token`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() + 86400000,
                scopes: [],
            } )
            expect( use_provider_store.getState().is_expired( `oura` ) ).toBe( false )
        } )

        it( `returns true for expired token`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() - 1000,
                scopes: [],
            } )
            expect( use_provider_store.getState().is_expired( `oura` ) ).toBe( true )
        } )

    } )

    describe( `is_expiring_soon`, () => {

        it( `returns false when token expires in more than 3 days`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() + 5 * 24 * 60 * 60 * 1000, // 5 days
                scopes: [],
            } )
            expect( use_provider_store.getState().is_expiring_soon( `oura` ) ).toBe( false )
        } )

        it( `returns true when token expires within 3 days`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() + 2 * 24 * 60 * 60 * 1000, // 2 days
                scopes: [],
            } )
            expect( use_provider_store.getState().is_expiring_soon( `oura` ) ).toBe( true )
        } )

        it( `returns false when token is already expired`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `token`,
                expires_at: Date.now() - 1000,
                scopes: [],
            } )
            expect( use_provider_store.getState().is_expiring_soon( `oura` ) ).toBe( false )
        } )

    } )

    describe( `get_token`, () => {

        it( `returns null for unknown provider`, () => {
            expect( use_provider_store.getState().get_token( `unknown` ) ).toBeNull()
        } )

        it( `returns token for valid connection`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `mytoken`,
                expires_at: Date.now() + 86400000,
                scopes: [],
            } )
            expect( use_provider_store.getState().get_token( `oura` ) ).toBe( `mytoken` )
        } )

        it( `returns null for expired token`, () => {
            use_provider_store.getState().connect_provider( `oura`, {
                access_token: `expired`,
                expires_at: Date.now() - 1000,
                scopes: [],
            } )
            expect( use_provider_store.getState().get_token( `oura` ) ).toBeNull()
        } )

    } )

} )
