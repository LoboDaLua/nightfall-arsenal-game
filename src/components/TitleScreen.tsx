import { useState } from 'react';
import { WEAPONS, WEARABLES } from '../game/rules';

interface TitleScreenProps {
  bestScore: number;
  touchControlsEnabled: boolean;
  onStart: () => void;
  onOpenCustomize: () => void;
  onToggleTouch: () => void;
}

export function TitleScreen({
  bestScore,
  touchControlsEnabled,
  onStart,
  onOpenCustomize,
  onToggleTouch,
}: TitleScreenProps) {
  const [controlsOpen, setControlsOpen] = useState(false);
  return (
    <div data-gamepad-title className="fixed inset-0 pointer-events-none flex flex-col p-5 sm:p-10 z-20 overflow-y-auto">
      {/* Upper-Left Lockup over calm dark nocturnal sky */}
      <div className="max-w-xl pt-2 sm:pt-4 pointer-events-auto">
        <svg
          viewBox="0 0 420 118"
          className="w-full max-w-[400px] h-auto drop-shadow-[0_6px_14px_rgba(0,0,0,0.9)]"
          role="img"
          aria-label="Nightfall Arsenal"
        >
          {/* Crescent Moon & Crossed Weapons Emblem */}
          <circle cx="48" cy="54" r="34" fill="#131c33" stroke="#7dd3fc" strokeWidth="2.5" />
          <path
            d="M52 25C36 27 25 40 25 56C25 71 36 83 51 85C41 79 36 68 36 55C36 42 42 31 52 25Z"
            fill="#dbeafe"
          />
          <path d="M36 74L72 30L76 34L40 78Z" fill="#f59e0b" stroke="#05070e" strokeWidth="2" />
          <path d="M35 34L75 74L71 78L31 38Z" fill="#7dd3fc" stroke="#05070e" strokeWidth="2" />

          {/* Title Wordmark */}
          <text
            x="98"
            y="53"
            fill="#f8fafc"
            stroke="#05070e"
            strokeWidth="5"
            paintOrder="stroke fill"
            fontFamily="ui-monospace, monospace"
            fontWeight="900"
            fontSize="36"
            letterSpacing="2"
          >
            NIGHTFALL
          </text>
          <text
            x="100"
            y="88"
            fill="#f59e0b"
            stroke="#05070e"
            strokeWidth="4.5"
            paintOrder="stroke fill"
            fontFamily="ui-monospace, monospace"
            fontWeight="900"
            fontSize="28"
            letterSpacing="5"
          >
            ARSENAL
          </text>
        </svg>

        <div className="mt-4 flex flex-col items-start gap-2">
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStart();
            }}
            className="ps1-button w-56 px-5 py-2.5 text-left text-sm sm:text-base font-black tracking-widest uppercase text-amber-200 border-amber-400 cursor-pointer"
          >
            Enter Clearing
          </button>

          <button
            type="button"
            data-testid="open-customize-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onOpenCustomize();
            }}
            className="ps1-button w-56 px-5 py-2.5 text-left text-xs sm:text-sm font-black tracking-wider uppercase text-emerald-200 border-emerald-400 cursor-pointer"
          >
            Customize Look
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleTouch();
            }}
            aria-pressed={touchControlsEnabled}
            className={`ps1-button w-56 px-5 py-2.5 text-left text-xs sm:text-sm font-bold tracking-wider uppercase cursor-pointer ${
              touchControlsEnabled
                ? 'border-sky-400 text-sky-200 bg-sky-950/90'
                : 'border-slate-500 text-slate-300'
            }`}
          >
            Phone Controls: {touchControlsEnabled ? 'ON' : 'OFF'}
          </button>
          <button type="button" className="ps1-button w-56 px-5 py-2.5 text-left text-xs sm:text-sm font-bold tracking-wider uppercase text-slate-300 cursor-pointer"
            aria-expanded={controlsOpen} aria-controls="title-controls" onClick={() => setControlsOpen((open) => !open)}>
            Controls {controlsOpen ? '−' : '+'}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-bold tracking-widest uppercase hud-text-stroke tabular-nums">
          {bestScore > 0 && <span className="text-slate-300">Best Score: {bestScore}</span>}
          <span className="text-sky-300">5 Realms · {Object.keys(WEAPONS).length} Weapons · {Object.keys(WEARABLES).length} Relics</span>
        </div>
        {controlsOpen && (
          <div id="title-controls" className="mt-3 max-w-lg hud-plate p-3 text-[11px] leading-relaxed text-slate-200">
            <p><strong className="text-amber-200">Keyboard:</strong> WASD move · mouse aim · C/V or mouse buttons attack · Space dash · F parry · E interact · X relic · T next wave · R heal · Q/1–4 swap · Esc pause, then Inventory</p>
            <p className="mt-2"><strong className="text-amber-200">Controller:</strong> sticks move/aim · X/RB attack · Y/RT heavy · B/LT dash · LB parry · L3 relic · A interact · D-pad up next wave, down heal, left/right swap · Start pause</p>
            <p className="mt-2"><strong className="text-amber-200">Touch:</strong> enable Phone Controls and use the stick and action buttons.</p>
          </div>
        )}
      </div>
    </div>
  );
}
