import { useEffect, useRef, useState } from 'react';
import type { AuthUser } from '../auth/useAuth.ts';
import { UserIcon } from './icons.tsx';

type AccountMenuProps = {
  user: AuthUser | null;
  authEnabled: boolean;
  onLogin: () => void;
  onLogout: () => void;
};

export function AccountMenu({ user, authEnabled, onLogin, onLogout }: AccountMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('mousedown', closeOnOutsideClick);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  if (!user) {
    if (!authEnabled) return null;
    return (
      <button type="button" className="account-login" onClick={onLogin} aria-label="Entrar com Google" title="Entrar com Google">
        <UserIcon /><span>Entrar</span>
      </button>
    );
  }

  return (
    <div className="account-menu-wrap" ref={containerRef}>
      <button
        type="button"
        className="account-button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-label={`Conta de ${user.name}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        {user.avatarUrl
          ? <img className="account-avatar" src={user.avatarUrl} alt="" referrerPolicy="no-referrer" />
          : <span className="account-avatar" aria-hidden="true">{user.name.slice(0, 1).toUpperCase()}</span>}
        <span className="account-name">{user.name}</span>
      </button>
      {isOpen && (
        <div className="account-menu" role="menu">
          <div className="account-menu-header">
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" role="menuitem" onClick={() => {
            setIsOpen(false);
            onLogout();
          }}>
            Sair da conta
          </button>
        </div>
      )}
    </div>
  );
}
