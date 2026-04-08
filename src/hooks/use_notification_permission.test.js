import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'

// Mock notification module
vi.mock( '../modules/notifications/index.js', () => ( {
    get_permission: vi.fn().mockReturnValue( `default` ),
    request_permission: vi.fn().mockResolvedValue( `granted` ),
} ) )

import { use_notification_permission } from './use_notification_permission.js'
import { get_permission, request_permission } from '../modules/notifications/index.js'


beforeEach( () => {
    vi.clearAllMocks()
    get_permission.mockReturnValue( `default` )
    request_permission.mockResolvedValue( `granted` )
} )


describe( `use_notification_permission`, () => {

    it( `returns the current permission from get_permission`, () => {

        get_permission.mockReturnValue( `granted` )

        const { result } = renderHook( () => use_notification_permission() )
        expect( result.current.permission ).toBe( `granted` )

    } )

    it( `returns "default" when permission has not been requested`, () => {

        get_permission.mockReturnValue( `default` )

        const { result } = renderHook( () => use_notification_permission() )
        expect( result.current.permission ).toBe( `default` )

    } )

    it( `exposes a request function`, () => {

        const { result } = renderHook( () => use_notification_permission() )
        expect( typeof result.current.request ).toBe( `function` )

    } )

    it( `request calls request_permission and updates state`, async () => {

        request_permission.mockResolvedValueOnce( `granted` )

        const { result } = renderHook( () => use_notification_permission() )

        await act( async () => {
            const outcome = await result.current.request()
            expect( outcome ).toBe( `granted` )
        } )

        expect( request_permission ).toHaveBeenCalledOnce()
        expect( result.current.permission ).toBe( `granted` )

    } )

    it( `updates state to "denied" when user denies permission`, async () => {

        request_permission.mockResolvedValueOnce( `denied` )

        const { result } = renderHook( () => use_notification_permission() )

        await act( async () => {
            await result.current.request()
        } )

        expect( result.current.permission ).toBe( `denied` )

    } )

} )
