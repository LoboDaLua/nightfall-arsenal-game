import { useEffect, useRef, useState } from 'react';

interface TitleScreenProps {
  bestScore: number;
  touchControlsEnabled: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onStart: () => void;
  onOpenCustomize: () => void;
  onToggleTouch: () => void;
}

export function TitleScreen({ bestScore, touchControlsEnabled, muted, onToggleMute, onStart, onOpenCustomize, onToggleTouch }: TitleScreenProps) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const firstSettingRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!settingsOpen) return;
    firstSettingRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [settingsOpen]);

  return (
    <div data-gamepad-title className="fixed inset-0 z-20 flex items-end sm:items-center p-4 sm:p-10 pointer-events-none">
      <section className="title-menu pointer-events-auto w-full max-w-[350px]" aria-label="Main menu">
        <header className="title-mark">
          <div className="title-mark-copy">
            <h1>NIGHTFALL</h1>
            <p>MAIN MENU</p>
          </div>
          <span className="title-build">01</span>
        </header>
        <div className="title-menu-rule" />
        <nav className="title-menu-actions" aria-label="Main menu options">
          <button type="button" data-start="true" onClick={onStart} className="title-menu-primary">
            <span>Start game</span><kbd>ENTER</kbd>
          </button>
          <button type="button" data-testid="open-customize-btn" onClick={onOpenCustomize} className="title-menu-secondary">
            <span>Appearance</span><span className="title-menu-arrow">›</span>
          </button>
          <button type="button" onClick={() => setSettingsOpen((open) => !open)} aria-expanded={settingsOpen} aria-controls="title-settings" className="title-menu-secondary">
            <span>Options</span><span className="title-menu-arrow">{settingsOpen ? '−' : '+'}</span>
          </button>
        </nav>
        {settingsOpen && (
          <div className="title-settings" id="title-settings">
            <div className="title-settings-heading">SYSTEM OPTIONS</div>
            <div className="title-setting-row">
              <div><strong>Touch controls</strong><small>Show on-screen controls</small></div>
              <button ref={firstSettingRef} type="button" aria-pressed={touchControlsEnabled} onClick={onToggleTouch}>{touchControlsEnabled ? 'ON' : 'OFF'}</button>
            </div>
            <div className="title-setting-row">
              <div><strong>Audio</strong><small>Sound and ambience</small></div>
              <button type="button" aria-pressed={!muted} onClick={onToggleMute}>{muted ? 'OFF' : 'ON'}</button>
            </div>
            <div className="title-control-reference">
              <span>KEYBOARD</span>
              <p>Move WASD · Attack J / K · Dash Space · Parry F · Interact E · Pause Esc</p>
              <span>CONTROLLER</span>
              <p>Left stick move · Right stick aim · Face buttons attack / dash · Start pause</p>
            </div>
          </div>
        )}
        <footer className="title-menu-footer">
          <span>BEST SCORE <b>{bestScore.toLocaleString()}</b></span>
          <span>ENTER SELECT · ESC BACK</span>
        </footer>
      </section>
    </div>
  );
}
