import { describe, it, expect, beforeEach } from 'vitest'
import { get_local, set_local, remove_local } from './local_storage.js'

describe( `localStorage wrapper`, () => {

    beforeEach( () => {
        localStorage.clear()
    } )

    describe( `set_local / get_local`, () => {

        it( `stores and retrieves a string value`, () => {
            set_local( `test_key`, `hello` )
            expect( get_local( `test_key` ) ).toBe( `hello` )
        } )

        it( `stores and retrieves an object`, () => {
            const data = { name: `test`, count: 42 }
            set_local( `obj_key`, data )
            expect( get_local( `obj_key` ) ).toEqual( data )
        } )

        it( `stores and retrieves an array`, () => {
            const data = [ 1, 2, 3 ]
            set_local( `arr_key`, data )
            expect( get_local( `arr_key` ) ).toEqual( data )
        } )

        it( `stores and retrieves a number`, () => {
            set_local( `num_key`, 42 )
            expect( get_local( `num_key` ) ).toBe( 42 )
        } )

        it( `stores and retrieves a boolean`, () => {
            set_local( `bool_key`, true )
            expect( get_local( `bool_key` ) ).toBe( true )
        } )

        it( `stores null`, () => {
            set_local( `null_key`, null )
            expect( get_local( `null_key` ) ).toBe( null )
        } )

        it( `uses ghm_ prefix in actual localStorage`, () => {
            set_local( `my_key`, `value` )
            expect( localStorage.getItem( `ghm_my_key` ) ).toBe( `"value"` )
        } )

    } )

    describe( `get_local`, () => {

        it( `returns null for non-existent key`, () => {
            expect( get_local( `nonexistent` ) ).toBe( null )
        } )

        it( `returns null for invalid JSON`, () => {
            localStorage.setItem( `ghm_bad`, `{invalid json` )
            expect( get_local( `bad` ) ).toBe( null )
        } )

    } )

    describe( `remove_local`, () => {

        it( `removes a stored value`, () => {
            set_local( `to_remove`, `value` )
            expect( get_local( `to_remove` ) ).toBe( `value` )
            remove_local( `to_remove` )
            expect( get_local( `to_remove` ) ).toBe( null )
        } )

        it( `does not throw for non-existent key`, () => {
            expect( () => remove_local( `nonexistent` ) ).not.toThrow()
        } )

    } )

} )
