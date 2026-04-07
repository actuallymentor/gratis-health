import styled from 'styled-components'

const StyledSelect = styled.select`
    padding: var(--space-s) var(--space-m);
    min-height: 44px;
    background: var(--color-surface);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    font-family: var(--font-body);
    font-size: var(--font-size-body);
    cursor: pointer;
    transition: border-color 0.15s ease-out;
    appearance: none;
    background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' viewBox='0 0 12 8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%23888' stroke-width='2' fill='none'/%3E%3C/svg%3E");
    background-repeat: no-repeat;
    background-position: right var(--space-m) center;
    padding-right: var(--space-2xl);

    &:focus {
        outline: none;
        border-color: var(--color-accent);
    }

    option {
        background: var(--color-surface);
        color: var(--color-text);
    }
`

/**
 * Styled dropdown select
 * @param {Object} props - Standard HTML select props
 */
export default function Select( { children, ...rest } ) {
    return <StyledSelect { ...rest }>{ children }</StyledSelect>
}
