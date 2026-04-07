import { create } from 'zustand'
import { log } from 'mentie'
import { get_local, set_local } from '../modules/storage/local_storage.js'

const STORAGE_KEY = `settings`

const DEFAULT_SETTINGS = {
    theme: `dark`,
    notifications_enabled: true,
    last_background_check: null,
}

/**
 * Zustand store for user settings and preferences
 */
export const use_settings_store = create( ( set, get ) => ( {

    ...DEFAULT_SETTINGS,

    /**
     * Hydrate settings from localStorage
     */
    load_settings: () => {
        const stored = get_local( STORAGE_KEY ) || {}
        const merged = { ...DEFAULT_SETTINGS, ...stored }
        log.debug( `Settings loaded` )
        set( merged )
    },

    /**
     * Update a single setting
     * @param {string} key - Setting key
     * @param {*} value - New value
     */
    update_setting: ( key, value ) => {

        set( { [ key ]: value } )

        // Persist the full settings object (excluding store methods)
        const state = get()
        const settings = Object.fromEntries(
            Object.entries( state ).filter( ( [ k ] ) => typeof state[ k ] !== `function` )
        )
        set_local( STORAGE_KEY, settings )

    },

} ) )
