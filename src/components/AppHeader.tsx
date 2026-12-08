import { THEME_OPTIONS } from '../config/presentation.ts';
import type { AuthUser } from '../auth/useAuth.ts';
import type { PresentationTheme } from '../types.ts';
import { AccountMenu } from './AccountMenu.tsx';
import { SoundIcon, ThemeIcon } from './icons.tsx';

type AppHeaderProps = {
  theme: PresentationTheme;
  soundEnabled: boolean;
  volume: number;
  isThemeMenuOpen: boolean;
  authUser: AuthUser | null;
  authEnabled: boolean;
  onGoHome: () => void;
  onToggleThemeMenu: () => void;
  onSelectTheme: (theme: PresentationTheme) => void;
  onToggleSound: () => void;
  onVolumeChange: (volume: number) => void;
  onLogin: () => void;
  onLogout: () => void;
};

export function AppHeader({
  theme,
  soundEnabled,
  volume,
  isThemeMenuOpen,
  authUser,
  authEnabled,
  onGoHome,
  onToggleThemeMenu,
  onSelectTheme,
  onToggleSound,
  onVolumeChange,
  onLogin,
  onLogout
}: AppHeaderProps) {
  return (
    <header className="topbar">
      <button className="brand" onClick={onGoHome} aria-label="Voltar à página inicial">
        <span className="brand-mark">Q</span>
        <span>Quem Sabe Mais</span>
      </button>
      <div className="topbar-actions">
        <AccountMenu user={authUser} authEnabled={authEnabled} onLogin={onLogin} onLogout={onLogout} />
        <div className="presentation-controls" aria-label="Tema da interface">
          <button
            type="button"
            className="theme-mobile-toggle"
            aria-expanded={isThemeMenuOpen}
            aria-haspopup="true"
            aria-controls="theme-options"
            aria-label="Escolher tema"
            onClick={onToggleThemeMenu}
          >
            <ThemeIcon theme={theme} />
            <span className="theme-caret" aria-hidden="true">▾</span>
          </button>
          <div id="theme-options" className={`theme-switcher ${isThemeMenuOpen ? 'theme-switcher-open' : ''}`}>
            {THEME_OPTIONS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                className={`theme-option ${theme === value ? 'is-active' : ''}`}
                onClick={() => onSelectTheme(value)}
                aria-label={label}
                title={label}
                aria-pressed={theme === value}
              >
                <ThemeIcon theme={value} />
              </button>
            ))}
          </div>
        </div>
        <div className="sound-control">
          <button
            type="button"
            className="settings-toggle"
            aria-pressed={soundEnabled}
            aria-label={soundEnabled ? 'Desativar sons' : 'Ativar sons'}
            title={soundEnabled ? 'Desativar sons' : 'Ativar sons'}
            onClick={onToggleSound}
          >
            <SoundIcon enabled={soundEnabled} /><span>Sons</span>
          </button>
          <input
            className="volume-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(volume * 100)}
            aria-label="Volume geral"
            aria-valuetext={`${Math.round(volume * 100)}%`}
            title={`Volume geral: ${Math.round(volume * 100)}%`}
            onChange={(event) => onVolumeChange(Number(event.target.value) / 100)}
          />
        </div>
      </div>
    </header>
  );
}
