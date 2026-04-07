import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock provider store
let mock_is_connected = false
let mock_is_expired = false
let mock_is_expiring = false
const mock_disconnect = vi.fn()
let mock_providers_data = {}

vi.mock( `../../stores/provider_store.js`, () => ( {
    use_provider_store: Object.assign(
        vi.fn( ( selector ) => selector( {
            is_connected: () => mock_is_connected,
            is_expired: () => mock_is_expired,
            is_expiring_soon: () => mock_is_expiring,
            disconnect_provider: mock_disconnect,
        } ) ),
        {
            getState: () => ( { providers: mock_providers_data } ),
        }
    ),
} ) )

vi.mock( `mentie`, () => ( {
    random_string_of_length: vi.fn( () => `test_state_nonce_12345678901234` ),
} ) )

// Lazy import after mocks
import ProviderCard from './ProviderCard.jsx'


const mock_provider = {
    id: `oura`,
    name: `Oura Ring`,
    metrics: [
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm` },
        { id: `hrv`, label: `HRV`, unit: `ms` },
        { id: `readiness`, label: `Readiness`, unit: `` },
    ],
    oauth: {
        authorize_url: `https://cloud.ouraring.com/oauth/authorize`,
        response_type: `token`,
        scopes: [ `daily`, `heartrate`, `spo2`, `session` ],
    },
}


describe( `ProviderCard`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        mock_is_connected = false
        mock_is_expired = false
        mock_is_expiring = false
        mock_providers_data = {}
    } )


    it( `displays the provider name`, () => {
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Oura Ring` ) ).toBeTruthy()
    } )

    it( `shows "Not connected" when provider is not connected`, () => {
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Not connected` ) ).toBeTruthy()
    } )

    it( `shows "Connect" button when not connected`, () => {
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Connect` ) ).toBeTruthy()
    } )

    it( `shows "Connected" when provider is connected`, () => {
        mock_is_connected = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Connected` ) ).toBeTruthy()
    } )

    it( `shows "Disconnect" button when connected`, () => {
        mock_is_connected = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Disconnect` ) ).toBeTruthy()
    } )

    it( `shows metrics badge when connected and not expired`, () => {
        mock_is_connected = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `3 metrics available` ) ).toBeTruthy()
    } )

    it( `calls disconnect_provider when Disconnect is clicked`, () => {
        mock_is_connected = true
        render( <ProviderCard provider={ mock_provider } /> )
        fireEvent.click( screen.getByText( `Disconnect` ) )
        expect( mock_disconnect ).toHaveBeenCalledWith( `oura` )
    } )

    it( `shows "Expired" when token is expired`, () => {
        mock_is_connected = true
        mock_is_expired = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Expired` ) ).toBeTruthy()
    } )

    it( `shows expiry warning text when expired`, () => {
        mock_is_connected = true
        mock_is_expired = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( /Token expired — reconnect to resume monitoring/ ) ).toBeTruthy()
    } )

    it( `shows "Reconnect" button when expired`, () => {
        mock_is_connected = true
        mock_is_expired = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( `Reconnect` ) ).toBeTruthy()
    } )

    it( `does not show metrics badge when expired`, () => {
        mock_is_connected = true
        mock_is_expired = true
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.queryByText( /metrics available/ ) ).toBeNull()
    } )

    it( `shows expiring soon warning when token is expiring`, () => {
        mock_is_connected = true
        mock_is_expiring = true
        mock_providers_data = { oura: { expires_at: Date.now() + 2 * 24 * 60 * 60 * 1000 } }
        render( <ProviderCard provider={ mock_provider } /> )
        expect( screen.getByText( /Expires in 2 days/ ) ).toBeTruthy()
    } )

    it( `shows alert when VITE_OURA_CLIENT_ID is missing`, () => {
        const original_alert = window.alert
        window.alert = vi.fn()
        delete import.meta.env.VITE_OURA_CLIENT_ID

        render( <ProviderCard provider={ mock_provider } /> )
        fireEvent.click( screen.getByText( `Connect` ) )
        expect( window.alert ).toHaveBeenCalledWith( expect.stringContaining( `Missing VITE_OURA_CLIENT_ID` ) )

        window.alert = original_alert
    } )

} )
