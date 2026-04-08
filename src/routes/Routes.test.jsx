import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

// Mock all page components to simple stubs
vi.mock( `../components/pages/DashboardPage.jsx`, () => ( {
    default: () => <div data-testid="dashboard-page">Dashboard</div>,
} ) )

vi.mock( `../components/pages/AlertsPage.jsx`, () => ( {
    default: ( { create_mode } ) =>
        <div data-testid="alerts-page">Alerts{ create_mode ? ` (create)` : `` }</div>,
} ) )

vi.mock( `../components/pages/SettingsPage.jsx`, () => ( {
    default: () => <div data-testid="settings-page">Settings</div>,
} ) )

vi.mock( `../components/pages/OAuthCallbackHandler.jsx`, () => ( {
    default: () => <div data-testid="oauth-callback">OAuth Callback</div>,
} ) )

import AppRoutes from './Routes.jsx'


const render_route = ( path ) => render(
    <MemoryRouter initialEntries={ [ path ] }>
        <AppRoutes />
    </MemoryRouter>
)


describe( `AppRoutes`, () => {

    it( `renders DashboardPage at /`, () => {
        render_route( `/` )
        expect( screen.getByTestId( `dashboard-page` ) ).toBeTruthy()
    } )

    it( `renders AlertsPage at /alerts`, () => {
        render_route( `/alerts` )
        expect( screen.getByTestId( `alerts-page` ) ).toBeTruthy()
        expect( screen.getByText( `Alerts` ) ).toBeTruthy()
    } )

    it( `renders AlertsPage in create mode at /alerts/new`, () => {
        render_route( `/alerts/new` )
        expect( screen.getByTestId( `alerts-page` ) ).toBeTruthy()
        expect( screen.getByText( `Alerts (create)` ) ).toBeTruthy()
    } )

    it( `renders SettingsPage at /settings`, () => {
        render_route( `/settings` )
        expect( screen.getByTestId( `settings-page` ) ).toBeTruthy()
    } )

    it( `renders OAuthCallbackHandler at /settings/connect/:provider_id`, () => {
        render_route( `/settings/connect/oura` )
        expect( screen.getByTestId( `oauth-callback` ) ).toBeTruthy()
    } )

    it( `redirects unknown routes to /`, () => {
        render_route( `/nonexistent/path` )
        expect( screen.getByTestId( `dashboard-page` ) ).toBeTruthy()
    } )

    it( `redirects /random to /`, () => {
        render_route( `/random` )
        expect( screen.getByTestId( `dashboard-page` ) ).toBeTruthy()
    } )

} )
