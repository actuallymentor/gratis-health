import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock dependencies
let mock_notifications_enabled = true
const mock_update_setting = vi.fn()

vi.mock( `../../stores/settings_store.js`, () => ( {
    use_settings_store: vi.fn( ( selector ) => selector( {
        notifications_enabled: mock_notifications_enabled,
        update_setting: mock_update_setting,
    } ) ),
} ) )

const mock_get_permission = vi.fn( () => `granted` )
const mock_request_permission = vi.fn()

vi.mock( `../../modules/notifications/index.js`, () => ( {
    get_permission: ( ...args ) => mock_get_permission( ...args ),
    request_permission: ( ...args ) => mock_request_permission( ...args ),
} ) )

vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_providers: vi.fn( () => [
        { id: `oura`, name: `Oura Ring`, metrics: [ { id: `hr` } ], oauth: {} },
    ] ),
} ) )

// Mock ProviderCard to simplify testing
vi.mock( `../molecules/ProviderCard.jsx`, () => ( {
    default: ( { provider } ) => <div data-testid={ `provider-card-${ provider.id }` }>{ provider.name }</div>,
} ) )

// Lazy import after mocks
import SettingsPage from './SettingsPage.jsx'


describe( `SettingsPage`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        mock_notifications_enabled = true
        mock_get_permission.mockReturnValue( `granted` )
    } )


    it( `renders "Wearable Devices" section title`, () => {
        render( <SettingsPage /> )
        expect( screen.getByText( `Wearable Devices` ) ).toBeTruthy()
    } )

    it( `renders a ProviderCard for each registered provider`, () => {
        render( <SettingsPage /> )
        expect( screen.getByTestId( `provider-card-oura` ) ).toBeTruthy()
        expect( screen.getByText( `Oura Ring` ) ).toBeTruthy()
    } )

    it( `renders "Notifications" section title`, () => {
        render( <SettingsPage /> )
        expect( screen.getByText( `Notifications` ) ).toBeTruthy()
    } )

    it( `shows "Disable" button when notifications are enabled`, () => {
        mock_notifications_enabled = true
        render( <SettingsPage /> )
        expect( screen.getByText( `Disable` ) ).toBeTruthy()
    } )

    it( `shows "Enable" button when notifications are disabled`, () => {
        mock_notifications_enabled = false
        render( <SettingsPage /> )
        expect( screen.getByText( `Enable` ) ).toBeTruthy()
    } )

    it( `shows current permission status`, () => {
        // In jsdom, Notification API is not available, so it shows "unavailable"
        render( <SettingsPage /> )
        expect( screen.getByText( /Permission:/ ) ).toBeTruthy()
    } )

    it( `shows Enabled/Disabled label based on state`, () => {
        mock_notifications_enabled = true
        render( <SettingsPage /> )
        expect( screen.getByText( /Enabled/ ) ).toBeTruthy()
    } )

    it( `calls update_setting to toggle notifications off`, () => {
        mock_notifications_enabled = true
        render( <SettingsPage /> )
        fireEvent.click( screen.getByText( `Disable` ) )
        expect( mock_update_setting ).toHaveBeenCalledWith( `notifications_enabled`, false )
    } )

    it( `calls update_setting to toggle notifications on`, () => {
        mock_notifications_enabled = false
        mock_get_permission.mockReturnValue( `granted` )
        render( <SettingsPage /> )
        fireEvent.click( screen.getByText( `Enable` ) )
        expect( mock_update_setting ).toHaveBeenCalledWith( `notifications_enabled`, true )
    } )

    it( `requests permission when enabling and permission is default`, async () => {
        mock_notifications_enabled = false
        mock_get_permission.mockReturnValue( `default` )
        render( <SettingsPage /> )
        fireEvent.click( screen.getByText( `Enable` ) )
        // request_permission should be called because permission is "default"
        expect( mock_request_permission ).toHaveBeenCalledTimes( 1 )
    } )

    it( `does not request permission when disabling`, () => {
        mock_notifications_enabled = true
        render( <SettingsPage /> )
        fireEvent.click( screen.getByText( `Disable` ) )
        expect( mock_request_permission ).not.toHaveBeenCalled()
    } )

    it( `shows blocked message and disables Enable button when permission is denied`, () => {
        mock_notifications_enabled = false
        mock_get_permission.mockReturnValue( `denied` )
        render( <SettingsPage /> )
        expect( screen.getByText( /Permission blocked/ ) ).toBeTruthy()
        expect( screen.getByText( `Enable` ).disabled ).toBe( true )
    } )

    it( `does not enable notifications when permission is denied`, () => {
        mock_notifications_enabled = false
        mock_get_permission.mockReturnValue( `denied` )
        render( <SettingsPage /> )
        fireEvent.click( screen.getByText( `Enable` ) )
        expect( mock_update_setting ).not.toHaveBeenCalled()
    } )

    it( `does not enable notifications when user denies the permission prompt`, async () => {
        mock_notifications_enabled = false
        // Permission starts as "default", prompt will be shown
        mock_get_permission
            .mockReturnValueOnce( `granted` )   // render-time read
            .mockReturnValueOnce( `default` )   // first read in toggle_notifications
            .mockReturnValueOnce( `denied` )    // re-read after prompt returns
        mock_request_permission.mockResolvedValue( `denied` )

        render( <SettingsPage /> )
        await fireEvent.click( screen.getByText( `Enable` ) )

        // Should have requested permission then re-read and found "denied"
        expect( mock_request_permission ).toHaveBeenCalledTimes( 1 )
        expect( mock_update_setting ).not.toHaveBeenCalled()
    } )

    it( `enables notifications when user grants the permission prompt`, async () => {
        mock_notifications_enabled = false
        mock_get_permission
            .mockReturnValueOnce( `granted` )   // render-time read
            .mockReturnValueOnce( `default` )   // first read in toggle_notifications
            .mockReturnValueOnce( `granted` )   // re-read after prompt returns
        mock_request_permission.mockResolvedValue( `granted` )

        render( <SettingsPage /> )
        await fireEvent.click( screen.getByText( `Enable` ) )

        expect( mock_request_permission ).toHaveBeenCalledTimes( 1 )
        expect( mock_update_setting ).toHaveBeenCalledWith( `notifications_enabled`, true )
    } )

} )
