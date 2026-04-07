import styled from 'styled-components'

const COLORS = {
    green: `var(--status-green)`,
    orange: `var(--status-orange)`,
    red: `var(--status-red)`,
    grey: `var(--status-grey)`,
}

const Dot = styled.span`
    display: inline-block;
    width: ${ ( { $size } ) => $size || 10 }px;
    height: ${ ( { $size } ) => $size || 10 }px;
    border-radius: 50%;
    background: ${ ( { $status } ) => COLORS[ $status ] || COLORS.grey };
    flex-shrink: 0;
`

/**
 * Small colored circle indicating status
 * @param {Object} props
 * @param {'green'|'orange'|'red'|'grey'} props.status
 * @param {number} [props.size=10]
 */
export default function StatusDot( { status = `grey`, size, ...rest } ) {
    return <Dot $status={ status } $size={ size } { ...rest } />
}
