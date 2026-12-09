import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Logo } from './Logo';
import { cx } from './cx';

export interface SidebarItem {
  to: string;
  label: string;
}

interface SidebarProps {
  items: ReadonlyArray<SidebarItem>;
  footer?: ReactNode;
}

/** Admin navigation. Collapses into a top bar under 1100px (see ui.css). */
export function Sidebar({ items, footer }: SidebarProps) {
  return (
    <nav className="sidebar" aria-label="Admin">
      <div className="sidebar__brand">
        <Logo size={44} glow="soft" />
        <div>
          <div className="sidebar__title">TYPE X</div>
          <div className="sidebar__sub">admin</div>
        </div>
      </div>
      <ul className="sidebar__list">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink to={item.to} className={({ isActive }) => cx('sidebar__link', isActive && 'sidebar__link--on')}>
              {item.label}
            </NavLink>
          </li>
        ))}
      </ul>
      {footer && <div className="sidebar__footer">{footer}</div>}
    </nav>
  );
}
