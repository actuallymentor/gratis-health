import 'fake-indexeddb/auto'
import { describe, it, expect, beforeEach } from 'vitest'
import {
    open_db,
    store_metric_points,
    query_metric_range,
    get_latest_metric_point,
    prune_old_data,
    save_alerts_to_idb,
    load_alerts_from_idb,
    save_evaluation_to_idb,
    load_evaluations_from_idb,
    save_setting_to_idb,
    load_setting_from_idb,
} from './indexed_db.js'


// Clear all object stores between tests
beforeEach( async () => {

    const db = await open_db()
    const stores = [ `metric_data`, `alerts`, `evaluations`, `settings_sync` ]
    const tx = db.transaction( stores, `readwrite` )

    for( const name of stores ) {
        tx.objectStore( name ).clear()
    }

    await tx.done

} )


describe( `open_db`, () => {

    it( `opens database and returns a handle`, async () => {
        const db = await open_db()
        expect( db ).toBeDefined()
        expect( db.name ).toBe( `gratis_health_db` )
    } )

    it( `returns the same cached handle on second call`, async () => {
        const db1 = await open_db()
        const db2 = await open_db()
        expect( db1 ).toBe( db2 )
    } )

    it( `creates the expected object stores`, async () => {
        const db = await open_db()
        expect( db.objectStoreNames.contains( `metric_data` ) ).toBe( true )
        expect( db.objectStoreNames.contains( `alerts` ) ).toBe( true )
        expect( db.objectStoreNames.contains( `evaluations` ) ).toBe( true )
        expect( db.objectStoreNames.contains( `settings_sync` ) ).toBe( true )
    } )

} )


describe( `store_metric_points / query_metric_range`, () => {

    const make_point = ( provider_id, metric_id, timestamp, value ) => ( {
        provider_id, metric_id, timestamp, value,
    } )

    it( `stores points and retrieves them by range`, async () => {

        const points = [
            make_point( `oura`, `hrv`, 1000, 45 ),
            make_point( `oura`, `hrv`, 2000, 50 ),
            make_point( `oura`, `hrv`, 3000, 55 ),
        ]

        await store_metric_points( points )

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 1000,
            end_timestamp: 3000,
        } )

        expect( result ).toHaveLength( 3 )
        expect( result[ 0 ].value ).toBe( 45 )
        expect( result[ 2 ].value ).toBe( 55 )

    } )

    it( `returns results sorted by timestamp`, async () => {

        // Insert out of order
        await store_metric_points( [
            make_point( `oura`, `hrv`, 3000, 55 ),
            make_point( `oura`, `hrv`, 1000, 45 ),
            make_point( `oura`, `hrv`, 2000, 50 ),
        ] )

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 1000,
            end_timestamp: 3000,
        } )

        expect( result[ 0 ].timestamp ).toBe( 1000 )
        expect( result[ 1 ].timestamp ).toBe( 2000 )
        expect( result[ 2 ].timestamp ).toBe( 3000 )

    } )

    it( `filters points outside the requested range`, async () => {

        await store_metric_points( [
            make_point( `oura`, `hrv`, 1000, 40 ),
            make_point( `oura`, `hrv`, 2000, 50 ),
            make_point( `oura`, `hrv`, 3000, 60 ),
            make_point( `oura`, `hrv`, 4000, 70 ),
        ] )

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 2000,
            end_timestamp: 3000,
        } )

        expect( result ).toHaveLength( 2 )
        expect( result[ 0 ].value ).toBe( 50 )
        expect( result[ 1 ].value ).toBe( 60 )

    } )

    it( `isolates data by provider and metric`, async () => {

        await store_metric_points( [
            make_point( `oura`, `hrv`, 1000, 45 ),
            make_point( `oura`, `heart_rate`, 1000, 72 ),
            make_point( `garmin`, `hrv`, 1000, 50 ),
        ] )

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 0,
            end_timestamp: 5000,
        } )

        expect( result ).toHaveLength( 1 )
        expect( result[ 0 ].value ).toBe( 45 )

    } )

    it( `returns empty array when no data matches`, async () => {

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 0,
            end_timestamp: 5000,
        } )

        expect( result ).toEqual( [] )

    } )

    it( `upserts on duplicate compound keys`, async () => {

        await store_metric_points( [
            make_point( `oura`, `hrv`, 1000, 45 ),
        ] )

        // Same key, different value — should overwrite
        await store_metric_points( [
            make_point( `oura`, `hrv`, 1000, 99 ),
        ] )

        const result = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 0,
            end_timestamp: 5000,
        } )

        expect( result ).toHaveLength( 1 )
        expect( result[ 0 ].value ).toBe( 99 )

    } )

} )


describe( `get_latest_metric_point`, () => {

    it( `returns the most recent data point`, async () => {

        await store_metric_points( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 1000, value: 40 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 3000, value: 60 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 2000, value: 50 },
        ] )

        const latest = await get_latest_metric_point( { provider_id: `oura`, metric_id: `hrv` } )
        expect( latest.value ).toBe( 60 )
        expect( latest.timestamp ).toBe( 3000 )

    } )

    it( `returns null when no data exists`, async () => {

        const latest = await get_latest_metric_point( { provider_id: `oura`, metric_id: `hrv` } )
        expect( latest ).toBeNull()

    } )

    it( `isolates by provider and metric`, async () => {

        await store_metric_points( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: 1000, value: 40 },
            { provider_id: `oura`, metric_id: `heart_rate`, timestamp: 2000, value: 72 },
        ] )

        const latest = await get_latest_metric_point( { provider_id: `oura`, metric_id: `hrv` } )
        expect( latest.value ).toBe( 40 )

    } )

} )


describe( `prune_old_data`, () => {

    it( `removes data older than the specified threshold`, async () => {

        const now = Date.now()
        const old = now - 200 * 24 * 60 * 60 * 1000
        const recent = now - 10 * 24 * 60 * 60 * 1000

        await store_metric_points( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: old, value: 30 },
            { provider_id: `oura`, metric_id: `hrv`, timestamp: recent, value: 50 },
        ] )

        await prune_old_data( 120 )

        const remaining = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 0,
            end_timestamp: now + 1000,
        } )

        expect( remaining ).toHaveLength( 1 )
        expect( remaining[ 0 ].value ).toBe( 50 )

    } )

    it( `keeps all data when nothing is old enough`, async () => {

        const now = Date.now()
        const recent = now - 5 * 24 * 60 * 60 * 1000

        await store_metric_points( [
            { provider_id: `oura`, metric_id: `hrv`, timestamp: recent, value: 50 },
        ] )

        await prune_old_data( 120 )

        const remaining = await query_metric_range( {
            provider_id: `oura`,
            metric_id: `hrv`,
            start_timestamp: 0,
            end_timestamp: now + 1000,
        } )

        expect( remaining ).toHaveLength( 1 )

    } )

} )


describe( `alerts IDB round-trip`, () => {

    it( `saves and loads alerts`, async () => {

        const alerts = [
            { id: `a1`, metric_id: `hrv`, provider_id: `oura`, threshold_sigma: 2 },
            { id: `a2`, metric_id: `heart_rate`, provider_id: `oura`, threshold_sigma: 3 },
        ]

        await save_alerts_to_idb( alerts )
        const loaded = await load_alerts_from_idb()

        expect( loaded ).toHaveLength( 2 )
        expect( loaded.find( a => a.id === `a1` ).threshold_sigma ).toBe( 2 )

    } )

    it( `replaces all alerts on save (not append)`, async () => {

        await save_alerts_to_idb( [ { id: `a1`, metric_id: `hrv` } ] )
        await save_alerts_to_idb( [ { id: `a2`, metric_id: `heart_rate` } ] )

        const loaded = await load_alerts_from_idb()
        expect( loaded ).toHaveLength( 1 )
        expect( loaded[ 0 ].id ).toBe( `a2` )

    } )

} )


describe( `evaluations IDB round-trip`, () => {

    it( `saves and loads evaluations`, async () => {

        await save_evaluation_to_idb( `a1`, { status: `red`, z_score: 2.5, checked_at: 1000 } )
        await save_evaluation_to_idb( `a2`, { status: `green`, z_score: 0.3, checked_at: 2000 } )

        const loaded = await load_evaluations_from_idb()
        expect( loaded ).toHaveLength( 2 )

        const red = loaded.find( e => e.alert_id === `a1` )
        expect( red.status ).toBe( `red` )
        expect( red.z_score ).toBe( 2.5 )

    } )

    it( `upserts evaluation by alert_id`, async () => {

        await save_evaluation_to_idb( `a1`, { status: `red`, z_score: 2.5 } )
        await save_evaluation_to_idb( `a1`, { status: `green`, z_score: 0.3 } )

        const loaded = await load_evaluations_from_idb()
        expect( loaded ).toHaveLength( 1 )
        expect( loaded[ 0 ].status ).toBe( `green` )

    } )

} )


describe( `settings IDB round-trip`, () => {

    it( `saves and loads a setting`, async () => {

        await save_setting_to_idb( `notifications_enabled`, true )
        const value = await load_setting_from_idb( `notifications_enabled` )
        expect( value ).toBe( true )

    } )

    it( `returns undefined for missing setting`, async () => {

        const value = await load_setting_from_idb( `nonexistent_key` )
        expect( value ).toBeUndefined()

    } )

    it( `overwrites existing setting`, async () => {

        await save_setting_to_idb( `theme`, `dark` )
        await save_setting_to_idb( `theme`, `light` )
        const value = await load_setting_from_idb( `theme` )
        expect( value ).toBe( `light` )

    } )

} )
