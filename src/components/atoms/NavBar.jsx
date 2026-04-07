import { NavLink } from 'react-router-dom'
import styled from 'styled-components'

const Nav = styled.nav`
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: var(--space-s) var(--space-l);
    padding: var(--space-m) 0;
    margin-bottom: var(--space-xl);
    border-bottom: 1px solid var(--color-border);
`

const Brand = styled.span`
    font-family: var(--font-heading);
    font-weight: 500;
    font-size: var(--font-size-h3);
    color: var(--color-accent);
    margin-right: auto;
`

const StyledLink = styled( NavLink )`
    color: var(--color-text-muted);
    font-weight: 500;
    padding: var(--space-xs) var(--space-s);
    border-radius: var(--radius);
    transition: color 0.15s ease-out;
    min-height: 44px;
    display: inline-flex;
    align-items: center;

    &:hover {
        color: var(--color-text);
    }

    &.active {
        color: var(--color-accent);
    }
`

/**
 * Top navigation bar with links to main pages
 */
export default function NavBar() {

    return <Nav>
        <Brand>Gratis</Brand>
        <StyledLink to="/">Dashboard</StyledLink>
        <StyledLink to="/alerts">Alerts</StyledLink>
        <StyledLink to="/settings">Settings</StyledLink>
    </Nav>

}
