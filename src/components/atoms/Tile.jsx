import styled from 'styled-components'

const STATUS_COLORS = {
    green: { bg: `var(--status-green-bg)`, border: `var(--status-green)` },
    orange: { bg: `var(--status-orange-bg)`, border: `var(--status-orange)` },
    red: { bg: `var(--status-red-bg)`, border: `var(--status-red)` },
    grey: { bg: `var(--status-grey-bg)`, border: `var(--status-grey)` },
}

const StyledTile = styled.div`
    background: ${ ( { $status } ) => STATUS_COLORS[ $status ]?.bg || STATUS_COLORS.grey.bg };
    border: 2px solid ${ ( { $status } ) => STATUS_COLORS[ $status ]?.border || STATUS_COLORS.grey.border };
    border-radius: var(--radius-lg);
    padding: var(--space-l);
    display: flex;
    flex-direction: column;
    gap: var(--space-s);
    transition: border-color 0.2s ease-out, background 0.2s ease-out;
`

/**
 * Card wrapper with status-colored background and border
 * @param {Object} props
 * @param {'green'|'orange'|'red'|'grey'} props.status - Visual status
 * @param {React.ReactNode} props.children
 */
export default function Tile( { status = `grey`, children, ...rest } ) {
    return <StyledTile $status={ status } { ...rest }>{ children }</StyledTile>
}
