import styled from 'styled-components'

const StyledInput = styled.input`
    width: 100%;
    padding: var(--space-s) var(--space-m);
    min-height: 44px;
    background: var(--color-surface);
    color: var(--color-text);
    border: 1px solid var(--color-border);
    border-radius: var(--radius);
    font-family: var(--font-body);
    font-size: var(--font-size-body);
    transition: border-color 0.15s ease-out;

    &:focus {
        outline: none;
        border-color: var(--color-accent);
    }

    &::placeholder {
        color: var(--color-text-muted);
    }
`

/**
 * Styled text/number input
 * @param {Object} props - Standard HTML input props
 */
export default function Input( props ) {
    return <StyledInput { ...props } />
}
