import styled from 'styled-components'

const StyledBadge = styled.span`
    display: inline-block;
    padding: var(--space-xs) var(--space-s);
    font-size: var(--font-size-small);
    font-weight: 600;
    border-radius: 100px;
    background: var(--color-surface-raised);
    color: var(--color-text-muted);
    white-space: nowrap;
`

/**
 * Small pill-shaped label for units, provider names, etc.
 * @param {Object} props
 * @param {React.ReactNode} props.children
 */
export default function Badge( { children, ...rest } ) {
    return <StyledBadge { ...rest }>{ children }</StyledBadge>
}
