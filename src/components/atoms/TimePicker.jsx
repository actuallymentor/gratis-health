import styled from 'styled-components'

const StyledTime = styled.input`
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

    &:focus {
        outline: none;
        border-color: var(--color-accent);
    }

    &::-webkit-calendar-picker-indicator {
        filter: invert(0.7);
        cursor: pointer;
    }
`

/**
 * Time picker input (HH:mm format)
 * @param {Object} props - Standard HTML input props
 */
export default function TimePicker( props ) {
    return <StyledTime type="time" { ...props } />
}
