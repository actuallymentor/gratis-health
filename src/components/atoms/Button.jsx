import styled, { css } from 'styled-components'

const variant_styles = {
    primary: css`
        background: var(--color-accent);
        color: #0f0f0f;
        font-weight: 600;

        &:hover:not(:disabled) {
            background: var(--color-accent-hover);
        }
    `,
    secondary: css`
        background: transparent;
        color: var(--color-accent);
        border: 1px solid var(--color-accent);

        &:hover:not(:disabled) {
            background: hsla(190, 40%, 50%, 0.1);
        }
    `,
    danger: css`
        background: transparent;
        color: var(--status-red);
        border: 1px solid var(--status-red);

        &:hover:not(:disabled) {
            background: var(--status-red-bg);
        }
    `,
    ghost: css`
        background: transparent;
        color: var(--color-text-muted);

        &:hover:not(:disabled) {
            color: var(--color-text);
            background: var(--color-surface-raised);
        }
    `,
}

const StyledButton = styled.button`
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-s);
    padding: var(--space-s) var(--space-l);
    min-height: 44px;
    border: none;
    border-radius: var(--radius);
    font-family: var(--font-body);
    font-size: var(--font-size-body);
    cursor: pointer;
    transition: all 0.15s ease-out;
    white-space: nowrap;

    ${ ( { $variant } ) => variant_styles[ $variant ] || variant_styles.primary }

    &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
    }
`

/**
 * Button with variant styling and 44px minimum touch target
 * @param {Object} props
 * @param {'primary'|'secondary'|'danger'|'ghost'} [props.variant='primary']
 * @param {React.ReactNode} props.children
 */
export default function Button( { variant = `primary`, children, ...rest } ) {
    return <StyledButton $variant={ variant } { ...rest }>{ children }</StyledButton>
}
