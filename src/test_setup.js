import '@testing-library/jest-dom/vitest'

// Mock localStorage for tests
const local_store = {}

global.localStorage = {
    getItem: ( key ) => local_store[ key ] ?? null,
    setItem: ( key, value ) => {
        local_store[ key ] = String( value ) 
    },
    removeItem: ( key ) => {
        delete local_store[ key ] 
    },
    clear: () => {
        Object.keys( local_store ).forEach( k => delete local_store[ k ] ) 
    },
    get length() {
        return Object.keys( local_store ).length 
    },
    key: ( i ) => Object.keys( local_store )[ i ] ?? null,
}

// Mock sessionStorage
const session_store = {}

global.sessionStorage = {
    getItem: ( key ) => session_store[ key ] ?? null,
    setItem: ( key, value ) => {
        session_store[ key ] = String( value ) 
    },
    removeItem: ( key ) => {
        delete session_store[ key ] 
    },
    clear: () => {
        Object.keys( session_store ).forEach( k => delete session_store[ k ] ) 
    },
    get length() {
        return Object.keys( session_store ).length 
    },
    key: ( i ) => Object.keys( session_store )[ i ] ?? null,
}

// Clear storage between tests
beforeEach( () => {
    localStorage.clear()
    sessionStorage.clear()
} )
