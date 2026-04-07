import styled from 'styled-components'
import Button from './Button.jsx'

const Container = styled.div`
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-m);
    padding: var(--space-3xl) var(--space-xl);
    text-align: center;
    background: var(--color-surface);
    border: 1px dashed var(--color-border);
    border-radius: var(--radius-lg);
`

const Title = styled.h3`
    color: var(--color-text);
`

const Description = styled.p`
    color: var(--color-text-muted);
    max-width: 40ch;
`

/**
 * Centered empty state message with optional CTA button
 * @param {Object} props
 * @param {string} props.title
 * @param {string} [props.description]
 * @param {string} [props.action_label]
 * @param {Function} [props.on_action]
 */
export default function EmptyState( { title, description, action_label, on_action } ) {

    return <Container>
        <Title>{ title }</Title>
        { description && <Description>{ description }</Description> }
        { action_label && on_action && <Button onClick={ on_action }>{ action_label }</Button> }
    </Container>

}
