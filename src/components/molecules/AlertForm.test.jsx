import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

// Mock dependencies
const mock_navigate = vi.fn()
const mock_add_alert = vi.fn()
const mock_update_alert = vi.fn()
const mock_on_cancel = vi.fn()

vi.mock( `react-router-dom`, () => ( {
    useNavigate: () => mock_navigate,
} ) )

vi.mock( `react-hot-toast`, () => ( {
    default: {
        success: vi.fn(),
        error: vi.fn(),
    },
} ) )

vi.mock( `../../stores/alert_store.js`, () => ( {
    use_alert_store: vi.fn( ( selector ) => selector( {
        add_alert: mock_add_alert,
        update_alert: mock_update_alert,
    } ) ),
} ) )

vi.mock( `../../stores/provider_store.js`, () => ( {
    use_provider_store: vi.fn( ( selector ) => selector( {
        providers: { oura: { connected: true } },
    } ) ),
} ) )

vi.mock( `../../modules/providers/registry.js`, () => ( {
    get_all_metrics: vi.fn( () => [
        { id: `hrv`, label: `HRV (rMSSD)`, unit: `ms`, provider_id: `oura`, provider_name: `Oura Ring` },
        { id: `heart_rate`, label: `Heart Rate`, unit: `bpm`, provider_id: `oura`, provider_name: `Oura Ring` },
    ] ),
} ) )

vi.mock( `../../modules/notifications/index.js`, () => ( {
    get_permission: vi.fn( () => `granted` ),
    request_permission: vi.fn( () => Promise.resolve( `granted` ) ),
} ) )

import toast from 'react-hot-toast'
import { get_permission, request_permission } from '../../modules/notifications/index.js'
import { use_provider_store } from '../../stores/provider_store.js'
import AlertForm from './AlertForm.jsx'

describe( `AlertForm`, () => {

    beforeEach( () => {
        vi.clearAllMocks()
        get_permission.mockReturnValue( `granted` )
    } )

    it( `shows connect message when no providers are connected`, () => {
        use_provider_store.mockImplementation( ( selector ) => selector( {
            providers: {},
        } ) )

        render( <AlertForm /> )
        expect( screen.getByText( /Connect a wearable/ ) ).toBeTruthy()

        // Restore default mock
        use_provider_store.mockImplementation( ( selector ) => selector( {
            providers: { oura: { connected: true } },
        } ) )
    } )

    it( `renders metric dropdown with connected provider metrics`, () => {
        render( <AlertForm /> )
        expect( screen.getByText( /Select metric/ ) ).toBeTruthy()
        expect( screen.getByText( /HRV \(rMSSD\) \(Oura Ring\)/ ) ).toBeTruthy()
        expect( screen.getByText( /Heart Rate \(Oura Ring\)/ ) ).toBeTruthy()
    } )

    it( `shows sentence-style form labels`, () => {
        render( <AlertForm /> )
        expect( screen.getByText( `If` ) ).toBeTruthy()
        expect( screen.getByText( /is more than/ ) ).toBeTruthy()
        expect( screen.getByText( /standard deviations from its mean/ ) ).toBeTruthy()
        expect( screen.getByText( /and notify me/ ) ).toBeTruthy()
    } )

    it( `shows validation error when submitting without selecting a metric`, () => {
        render( <AlertForm /> )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( toast.error ).toHaveBeenCalledWith( `Please select a metric` )
    } )

    it( `calls add_alert on successful submission in create mode`, () => {
        render( <AlertForm /> )

        // Select a metric
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )

        // Submit the form
        fireEvent.click( screen.getByText( `Create Alert` ) )

        expect( mock_add_alert ).toHaveBeenCalledWith( expect.objectContaining( {
            provider_id: `oura`,
            metric_id: `hrv`,
            threshold_sigma: 2,
            check_time: `09:00`,
        } ) )
    } )

    it( `navigates to /alerts after successful creation`, () => {
        render( <AlertForm /> )
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( mock_navigate ).toHaveBeenCalledWith( `/alerts` )
    } )

    it( `requests notification permission if permission is default`, () => {
        get_permission.mockReturnValue( `default` )
        render( <AlertForm /> )
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( request_permission ).toHaveBeenCalled()
    } )

    it( `pre-fills form fields in edit mode`, () => {
        const editing_alert = {
            id: `a1`,
            provider_id: `oura`,
            metric_id: `hrv`,
            threshold_sigma: 3,
            lookback_days: 30,
            check_time: `11:00`,
        }

        render( <AlertForm editing_alert={ editing_alert } on_cancel={ mock_on_cancel } /> )
        expect( screen.getByText( `Save` ) ).toBeTruthy()
        expect( screen.getByText( `Cancel` ) ).toBeTruthy()
    } )

    it( `calls update_alert in edit mode`, () => {
        const editing_alert = {
            id: `a1`,
            provider_id: `oura`,
            metric_id: `hrv`,
            threshold_sigma: 2,
            lookback_days: 7,
            check_time: `09:00`,
        }

        render( <AlertForm editing_alert={ editing_alert } on_cancel={ mock_on_cancel } /> )
        fireEvent.click( screen.getByText( `Save` ) )

        expect( mock_update_alert ).toHaveBeenCalledWith( `a1`, expect.objectContaining( {
            provider_id: `oura`,
            metric_id: `hrv`,
        } ) )
        expect( mock_add_alert ).not.toHaveBeenCalled()
    } )

    it( `calls on_cancel when Cancel is clicked`, () => {
        const editing_alert = {
            id: `a1`,
            provider_id: `oura`,
            metric_id: `hrv`,
            threshold_sigma: 2,
            lookback_days: 7,
            check_time: `09:00`,
        }

        render( <AlertForm editing_alert={ editing_alert } on_cancel={ mock_on_cancel } /> )
        fireEvent.click( screen.getByText( `Cancel` ) )
        expect( mock_on_cancel ).toHaveBeenCalled()
    } )

    // Custom lookback validation

    it( `shows custom lookback input when Custom is selected`, () => {
        render( <AlertForm /> )
        const selects = screen.getAllByRole( `combobox` )
        // Third select is the lookback dropdown
        const lookback_select = selects[ 2 ]
        fireEvent.change( lookback_select, { target: { value: `custom` } } )
        expect( screen.getByPlaceholderText( `days` ) ).toBeTruthy()
    } )

    it( `rejects custom lookback with empty value`, () => {
        render( <AlertForm /> )
        // Select a metric first
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )

        // Switch to custom lookback
        const selects = screen.getAllByRole( `combobox` )
        fireEvent.change( selects[ 2 ], { target: { value: `custom` } } )

        // Submit without entering a value
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( toast.error ).toHaveBeenCalledWith( `Please enter a valid lookback period` )
        expect( mock_add_alert ).not.toHaveBeenCalled()
    } )

    it( `has min=1 constraint on custom lookback input to prevent invalid values`, () => {
        render( <AlertForm /> )
        const selects = screen.getAllByRole( `combobox` )
        fireEvent.change( selects[ 2 ], { target: { value: `custom` } } )

        const custom_input = screen.getByPlaceholderText( `days` )
        // HTML5 validation prevents 0 or negative values via min=1 attribute
        expect( custom_input.getAttribute( `min` ) ).toBe( `1` )
        expect( custom_input.getAttribute( `max` ) ).toBe( `365` )
    } )

    it( `accepts valid custom lookback`, () => {
        render( <AlertForm /> )
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )

        const selects = screen.getAllByRole( `combobox` )
        fireEvent.change( selects[ 2 ], { target: { value: `custom` } } )

        const custom_input = screen.getByPlaceholderText( `days` )
        fireEvent.change( custom_input, { target: { value: `45` } } )

        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( mock_add_alert ).toHaveBeenCalledWith( expect.objectContaining( {
            lookback_days: 45,
        } ) )
    } )

    it( `converts sigma to number before saving`, () => {
        render( <AlertForm /> )
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )

        // Change sigma to 3
        const selects = screen.getAllByRole( `combobox` )
        fireEvent.change( selects[ 1 ], { target: { value: `3` } } )

        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( mock_add_alert ).toHaveBeenCalledWith( expect.objectContaining( {
            threshold_sigma: 3,
        } ) )
        // Verify it's a number, not a string
        const saved = mock_add_alert.mock.calls[ 0 ][ 0 ]
        expect( typeof saved.threshold_sigma ).toBe( `number` )
    } )

    it( `pre-fills custom lookback correctly in edit mode`, () => {
        const editing_alert = {
            id: `a1`,
            provider_id: `oura`,
            metric_id: `hrv`,
            threshold_sigma: 2,
            lookback_days: 45,  // Custom — not a preset
            check_time: `09:00`,
        }

        render( <AlertForm editing_alert={ editing_alert } on_cancel={ mock_on_cancel } /> )
        // The custom input should be visible and pre-filled
        const custom_input = screen.getByPlaceholderText( `days` )
        expect( custom_input.value ).toBe( `45` )
    } )

    it( `does not request notification permission when already granted`, () => {
        get_permission.mockReturnValue( `granted` )
        render( <AlertForm /> )
        const [ metric_select ] = screen.getAllByRole( `combobox` )
        fireEvent.change( metric_select, { target: { value: `oura:hrv` } } )
        fireEvent.click( screen.getByText( `Create Alert` ) )
        expect( request_permission ).not.toHaveBeenCalled()
    } )

} )
