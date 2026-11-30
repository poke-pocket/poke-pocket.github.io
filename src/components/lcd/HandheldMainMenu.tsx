import type { ReactNode } from 'react';

/** Shared handheld menu layout; each world supplies its own entries and actions. */
export function HandheldMainMenu({header, featured, children, footer}:{header:ReactNode;featured?:ReactNode;children:ReactNode;footer?:ReactNode}) {
  return <div className="lcd-submenu">
    <div className="lcd-submenu-head">{header}</div>
    {featured}
    <div className="menu-rows-wrap">{children}</div>
    {footer}
  </div>;
}
