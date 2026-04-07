import { log } from 'mentie'

const PREFIX = `ghm_`

/**
 * Read a value from localStorage by key
 * @param {string} key - The storage key (without prefix)
 * @returns {*} Parsed value, or null if not found / parse error
 */
export const get_local = ( key ) => {

    try {
        const raw = localStorage.getItem( `${ PREFIX }${ key }` )
        if( raw === null ) return null
        return JSON.parse( raw )
    } catch ( error ) {
        log.warn( `Failed to read localStorage key "${ key }":`, error.message )
        return null
    }

}

/**
 * Write a value to localStorage
 * @param {string} key - The storage key (without prefix)
 * @param {*} value - The value to store (will be JSON-serialized)
 */
export const set_local = ( key, value ) => {

    try {
        localStorage.setItem( `${ PREFIX }${ key }`, JSON.stringify( value ) )
    } catch ( error ) {
        log.error( `Failed to write localStorage key "${ key }":`, error.message )
    }

}

/**
 * Remove a value from localStorage
 * @param {string} key - The storage key (without prefix)
 */
export const remove_local = ( key ) => {

    try {
        localStorage.removeItem( `${ PREFIX }${ key }` )
    } catch ( error ) {
        log.warn( `Failed to remove localStorage key "${ key }":`, error.message )
    }

}
