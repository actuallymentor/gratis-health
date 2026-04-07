import { describe, it, expect, vi, beforeEach } from 'vitest'
import { is_supported, get_permission, request_permission, send_notification } from './index.js'

describe( `notifications module`, () => {

    beforeEach( () => {
        // Reset Notification mock between tests
        delete global.Notification
    } )

    describe( `is_supported`, () => {

        it( `returns true when Notification API exists`, () => {
            global.Notification = { permission: `default` }
            expect( is_supported() ).toBe( true )
        } )

        it( `returns false when Notification API is missing`, () => {
            delete global.Notification
            // is_supported checks `'Notification' in window` — jsdom has window
            expect( is_supported() ).toBe( false )
        } )

    } )

    describe( `get_permission`, () => {

        it( `returns denied when not supported`, () => {
            delete global.Notification
            expect( get_permission() ).toBe( `denied` )
        } )

        it( `returns current permission when supported`, () => {
            global.Notification = { permission: `granted` }
            expect( get_permission() ).toBe( `granted` )
        } )

    } )

    describe( `request_permission`, () => {

        it( `returns denied when not supported`, async () => {
            delete global.Notification
            const result = await request_permission()
            expect( result ).toBe( `denied` )
        } )

        it( `calls Notification.requestPermission and returns result`, async () => {
            global.Notification = {
                permission: `default`,
                requestPermission: vi.fn().mockResolvedValue( `granted` ),
            }
            const result = await request_permission()
            expect( result ).toBe( `granted` )
            expect( Notification.requestPermission ).toHaveBeenCalled()
        } )

    } )

    describe( `send_notification`, () => {

        it( `does nothing when not supported`, () => {
            delete global.Notification
            // Should not throw
            expect( () => send_notification( { title: `Test`, body: `Body` } ) ).not.toThrow()
        } )

        it( `does nothing when permission not granted`, () => {
            global.Notification = vi.fn()
            global.Notification.permission = `default`
            send_notification( { title: `Test`, body: `Body` } )
            expect( Notification ).not.toHaveBeenCalledWith( `Test`, expect.anything() )
        } )

        it( `creates a Notification when permission is granted`, () => {
            global.Notification = vi.fn()
            global.Notification.permission = `granted`
            send_notification( { title: `HRV Alert`, body: `Your HRV is low` } )
            expect( Notification ).toHaveBeenCalledWith( `HRV Alert`, { body: `Your HRV is low`, icon: undefined } )
        } )

    } )

} )
