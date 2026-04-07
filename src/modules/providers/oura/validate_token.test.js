import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { validate_token } from './validate_token.js'

describe( `validate_token`, () => {

    const original_fetch = global.fetch

    beforeEach( () => {
        localStorage.clear()
        global.fetch = vi.fn()
    } )

    afterEach( () => {
        global.fetch = original_fetch
    } )

    it( `returns invalid when access_token is empty string`, async () => {
        const result = await validate_token( `` )
        expect( result ).toEqual( { valid: false, expires_at: null } )
        expect( global.fetch ).not.toHaveBeenCalled()
    } )

    it( `returns invalid when access_token is null`, async () => {
        const result = await validate_token( null )
        expect( result ).toEqual( { valid: false, expires_at: null } )
    } )

    it( `returns invalid without API call when token is locally expired`, async () => {
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: Date.now() - 10_000 },
        } ) )

        const result = await validate_token( `expired_token` )
        expect( result.valid ).toBe( false )
        expect( global.fetch ).not.toHaveBeenCalled()
    } )

    it( `returns valid when API responds 200`, async () => {
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: Date.now() + 86_400_000 },
        } ) )
        global.fetch.mockResolvedValue( { ok: true } )

        const result = await validate_token( `good_token` )
        expect( result.valid ).toBe( true )
        expect( global.fetch ).toHaveBeenCalledOnce()
    } )

    it( `returns invalid when API responds 401`, async () => {
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: Date.now() + 86_400_000 },
        } ) )
        global.fetch.mockResolvedValue( { ok: false, status: 401 } )

        const result = await validate_token( `bad_token` )
        expect( result.valid ).toBe( false )
    } )

    it( `returns invalid when API responds 500`, async () => {
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: Date.now() + 86_400_000 },
        } ) )
        global.fetch.mockResolvedValue( { ok: false, status: 500 } )

        const result = await validate_token( `server_error_token` )
        expect( result.valid ).toBe( false )
    } )

    it( `returns valid on network error as fallback`, async () => {
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: Date.now() + 86_400_000 },
        } ) )
        global.fetch.mockRejectedValue( new Error( `Network timeout` ) )

        const result = await validate_token( `offline_token` )
        expect( result.valid ).toBe( true )
    } )

    it( `includes expires_at from stored provider data`, async () => {
        const stored_expiry = Date.now() + 86_400_000
        localStorage.setItem( `ghm_providers`, JSON.stringify( {
            oura: { expires_at: stored_expiry },
        } ) )
        global.fetch.mockResolvedValue( { ok: true } )

        const result = await validate_token( `valid_token` )
        expect( result.expires_at ).toBe( stored_expiry )
    } )

} )
