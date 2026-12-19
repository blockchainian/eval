'use client';

import { Menu } from 'lucide-react';
import { useRef, type ReactNode } from 'react';
import styles from './header.module.css';

export function HeaderMenu({ children }: { children: ReactNode }) {
  const details = useRef<HTMLDetailsElement>(null);

  function closeMenu() {
    if (details.current?.open) {
      details.current.open = false;
      details.current.querySelector('summary')?.focus();
    }
  }

  return (
    <details
      ref={details}
      className={styles.mobileMenu}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) {
          closeMenu();
        }
      }}
    >
      <summary className={styles.iconControl} aria-label="Menu">
        <Menu size={19} aria-hidden="true" />
      </summary>
      <nav
        className={styles.menuPanel}
        aria-label="Main navigation"
        onClick={(event) => {
          if (event.target instanceof Element && event.target.closest('a')) {
            closeMenu();
          }
        }}
      >
        {children}
      </nav>
    </details>
  );
}
