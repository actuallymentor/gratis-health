import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

// MetricTile is mostly presentational — minimal mocking needed
import MetricTile from './MetricTile.jsx'


describe( `MetricTile`, () => {

    const base_props = {
        metric_label: `Heart Rate`,
        provider_name: `Oura Ring`,
        unit: `bpm`,
        current_value: 72,
        status: `green`,
        z_score: 0.5,
        mean: 70,
        std_dev: 5,
        threshold_sigma: 2,
        data_points: [],
        checked_at: Date.now(),
        last_synced: Date.now(),
    }


    it( `displays the metric label`, () => {
        render( <MetricTile { ...base_props } /> )
        expect( screen.getByText( `Heart Rate` ) ).toBeTruthy()
    } )

    it( `displays the provider name as a badge`, () => {
        render( <MetricTile { ...base_props } /> )
        expect( screen.getByText( `Oura Ring` ) ).toBeTruthy()
    } )

    it( `displays the current value`, () => {
        render( <MetricTile { ...base_props } /> )
        expect( screen.getByText( `72` ) ).toBeTruthy()
    } )

    it( `displays the unit`, () => {
        render( <MetricTile { ...base_props } /> )
        expect( screen.getByText( `bpm` ) ).toBeTruthy()
    } )

    it( `shows "--" when current value is null`, () => {
        render( <MetricTile { ...base_props } current_value={ null } /> )
        expect( screen.getByText( `--` ) ).toBeTruthy()
    } )

    it( `formats decimal values to one decimal place`, () => {
        render( <MetricTile { ...base_props } current_value={ 72.456 } /> )
        expect( screen.getByText( `72.5` ) ).toBeTruthy()
    } )

    it( `keeps integer values as integers`, () => {
        render( <MetricTile { ...base_props } current_value={ 72 } /> )
        expect( screen.getByText( `72` ) ).toBeTruthy()
    } )

    it( `displays z-score in footer`, () => {
        render( <MetricTile { ...base_props } z_score={ 1.3 } /> )
        expect( screen.getByText( `z = 1.3` ) ).toBeTruthy()
    } )

    it( `shows empty string for z-score when null`, () => {
        render( <MetricTile { ...base_props } z_score={ null } /> )
        expect( screen.queryByText( /z =/ ) ).toBeNull()
    } )

    it( `shows "Never" when checked_at is null`, () => {
        render( <MetricTile { ...base_props } checked_at={ null } /> )
        expect( screen.getByText( /Checked: Never/ ) ).toBeTruthy()
    } )

    it( `shows "No data" when last_synced is null`, () => {
        render( <MetricTile { ...base_props } last_synced={ null } /> )
        expect( screen.getByText( /Data: No data/ ) ).toBeTruthy()
    } )

    it( `shows "Today" when last synced is today`, () => {
        render( <MetricTile { ...base_props } last_synced={ Date.now() } /> )
        expect( screen.getByText( /Data: Today/ ) ).toBeTruthy()
    } )

    it( `does not render sparkline with 0 data points`, () => {
        const { container } = render( <MetricTile { ...base_props } data_points={ [] } /> )
        expect( container.querySelector( `svg` ) ).toBeNull()
    } )

    it( `does not render sparkline with 1 data point`, () => {
        const { container } = render( <MetricTile { ...base_props } data_points={ [ 72 ] } /> )
        expect( container.querySelector( `svg` ) ).toBeNull()
    } )

    it( `renders sparkline when more than 1 data point`, () => {
        const { container } = render( <MetricTile { ...base_props } data_points={ [ 70, 72, 71, 73 ] } /> )
        expect( container.querySelector( `svg` ) ).toBeTruthy()
    } )

    it( `does not show unit when unit is empty`, () => {
        const { container } = render( <MetricTile { ...base_props } unit="" /> )
        // Should not have any text that looks like "bpm"
        expect( screen.queryByText( `bpm` ) ).toBeNull()
    } )

} )
