import { describe, it, expect, vi, beforeEach } from 'vitest'
import { use_settings_store } from './settings_store.js'

// Mock IndexedDB module — SW sync is fire-and-forget
vi.mock( `../modules/storage/indexed_db.js`, () => ( {
    save_setting_to_idb: vi.fn( () => Promise.resolve() ),
} ) )

import { save_setting_to_idb } from '../modules/storage/indexed_db.js'

describe( `settings_store`, () => {

    beforeEach( () => {
        localStorage.clear()
        vi.clearAllMocks()
        use_settings_store.setState( {
            theme: `dark`,
            notifications_enabled: true,
            last_background_check: null,
        } )
    } )

    describe( `load_settings`, () => {

        it( `loads default values when localStorage is empty`, () => {
            use_settings_store.getState().load_settings()
            const state = use_settings_store.getState()
            expect( state.theme ).toBe( `dark` )
            expect( state.notifications_enabled ).toBe( true )
            expect( state.last_background_check ).toBeNull()
        } )

        it( `loads stored settings from localStorage`, () => {
            localStorage.setItem( `ghm_settings`, JSON.stringify( { theme: `light`, notifications_enabled: false } ) )
            use_settings_store.getState().load_settings()
            const state = use_settings_store.getState()
            expect( state.theme ).toBe( `light` )
            expect( state.notifications_enabled ).toBe( false )
        } )

        it( `merges partial stored settings with defaults`, () => {
            localStorage.setItem( `ghm_settings`, JSON.stringify( { theme: `light` } ) )
            use_settings_store.getState().load_settings()
            const state = use_settings_store.getState()
            expect( state.theme ).toBe( `light` )
            expect( state.notifications_enabled ).toBe( true )
            expect( state.last_background_check ).toBeNull()
        } )

        it( `syncs notifications_enabled to IndexedDB on load`, () => {
            localStorage.setItem( `ghm_settings`, JSON.stringify( { notifications_enabled: false } ) )
            use_settings_store.getState().load_settings()
            expect( save_setting_to_idb ).toHaveBeenCalledWith( `notifications_enabled`, false )
        } )

    } )

    describe( `update_setting`, () => {

        it( `updates a single setting in store state`, () => {
            use_settings_store.getState().update_setting( `theme`, `light` )
            expect( use_settings_store.getState().theme ).toBe( `light` )
        } )

        it( `persists the full settings object to localStorage`, () => {
            use_settings_store.getState().update_setting( `theme`, `light` )
            const stored = JSON.parse( localStorage.getItem( `ghm_settings` ) )
            expect( stored.theme ).toBe( `light` )
            expect( stored.notifications_enabled ).toBe( true )
        } )

        it( `filters out function keys when persisting`, () => {
            use_settings_store.getState().update_setting( `theme`, `light` )
            const stored = JSON.parse( localStorage.getItem( `ghm_settings` ) )
            const has_functions = Object.values( stored ).some( v => typeof v === `function` )
            expect( has_functions ).toBe( false )
        } )

        it( `syncs notifications_enabled to IndexedDB when that key is updated`, () => {
            use_settings_store.getState().update_setting( `notifications_enabled`, false )
            expect( save_setting_to_idb ).toHaveBeenCalledWith( `notifications_enabled`, false )
        } )

        it( `does not sync to IndexedDB for non-notification keys`, () => {
            use_settings_store.getState().update_setting( `theme`, `light` )
            expect( save_setting_to_idb ).not.toHaveBeenCalled()
        } )

    } )

} )
