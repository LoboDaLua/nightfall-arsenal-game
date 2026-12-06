import { Backpack, FlaskConical, Heart, PawPrint, Pause, Smartphone, Volume2, VolumeX } from 'lucide-react';
import { WEAPONS, WEARABLES } from '../game/rules';
import type { HudSnapshot, WeaponId } from '../game/types';
import { WeaponIcon } from './WeaponIcon';

interface GameHudProps {
  hud: HudSnapshot;
  onToggleMute: () => void;
  onToggleTouch: () => void;
  onPause: () => void;
  onUsePotion: () => void;
  onSelectWeapon: (id: WeaponId) => void;
  onInteract: () => void;
  onStartNextWave: () => void;
  onOpenInventory: () => void;
  onRerollRelics: () => void;
  onUseRelicAbility: () => void;
}

function Cooldown({ label, ratio, color }: { label: string; ratio: number; color: string }) {
  return (
    <div className="hud-cooldown" aria-label={`${label} ${ratio > 0 ? 'recharging' : 'ready'}`}>
      <span>{label}</span>
      <div className="hud-cooldown-track">
        <div style={{ width: `${Math.round((1 - Math.max(0, Math.min(1, ratio))) * 100)}%`, background: color }} />
      </div>
    </div>
  );
}

export function GameHud({
  hud, onToggleMute, onToggleTouch, onPause, onUsePotion, onSelectWeapon, onInteract, onStartNextWave, onOpenInventory, onRerollRelics, onUseRelicAbility,
}: GameHudProps) {
  const weapon = WEAPONS[hud.weaponId];
  const wearables = hud.equippedWearables.map((id) => WEARABLES[id]).filter(Boolean);
  const hpRatio = Math.max(0, Math.min(1, hud.hp / Math.max(1, hud.maxHp)));
  const shieldRatio = hud.maxShieldHp > 0 ? Math.max(0, Math.min(1, hud.shieldHp / hud.maxShieldHp)) : 0;
  const bossRatio = hud.bossMaxHp > 0 ? Math.max(0, Math.min(1, hud.bossHp / hud.bossMaxHp)) : 0;
  const lowHp = hud.hp <= Math.max(22, Math.round(hud.maxHp * 0.3));
  const minutes = Math.floor(hud.elapsedSeconds / 60).toString().padStart(2, '0');
  const seconds = (hud.elapsedSeconds % 60).toString().padStart(2, '0');

  return (
    <div className="game-hud fixed inset-0 pointer-events-none z-10">
      {lowHp && <div className="hud-low-health" />}
      <header className="hud-header">
        <div className="hud-location hud-plate">
          <div className="hud-eyebrow">{hud.mapName}</div>
          <div className="hud-location-line">
            <span data-testid="hud-map">{hud.mapId}/5</span>
            <span className="hud-separator">/</span>
            <span data-testid="hud-wave">{hud.isBossWave ? 'BOSS' : `WAVE ${hud.wave}/${hud.totalWavesInMap}`}</span>
          </div>
          <div className="hud-subline">
            <span>{minutes}:{seconds}</span>
            <span>{hud.waveKillsRemaining} FOES</span>
            <span data-testid="hud-score">{hud.score} PTS</span>
          </div>
        </div>

        <div className="hud-right">
          <div className="hud-vitals hud-plate">
            <Heart aria-hidden="true" size={20} className={lowHp ? 'text-rose-400' : 'text-emerald-400'} fill="currentColor" />
            <div className="hud-health">
              <span className="hud-vital-number" data-testid="hud-hp">{hud.hp}<small>/{hud.maxHp}</small></span>
              <div className="hud-health-track"><div style={{ width: `${hpRatio * 100}%` }} /></div>
              {hud.maxShieldHp > 0 && <div className="hud-shield-track"><div style={{ width: `${shieldRatio * 100}%` }} /></div>}
            </div>
            {hud.hotRemaining > 0 && <span className="hud-healing">+{Math.ceil(hud.hotRemaining)}</span>}
          </div>
          <button type="button" className="hud-resource hud-plate pointer-events-auto" data-testid="hud-potion-btn"
            onClick={(event) => { event.currentTarget.blur(); onUsePotion(); }} title="Drink healing potion (H)" aria-label={`Healing potions ${hud.potions} of ${hud.maxPotions}`}>
            <FlaskConical aria-hidden="true" size={20} className="text-emerald-300" />
            <span>{hud.potions}<small>/{hud.maxPotions}</small></span>
          </button>
          <div className="hud-active-weapon hud-plate" title={`${weapon.name}: ${weapon.primary.name} / ${weapon.secondary.name}`}>
            <WeaponIcon weaponId={hud.weaponId} className="w-6 h-6 shrink-0" />
            <div><div className="hud-eyebrow">WEAPON</div><div className="hud-weapon-name">{weapon.name}</div></div>
          </div>
          <div className="hud-tools pointer-events-auto">
            <button type="button" className="hud-tool" onClick={(event) => { event.currentTarget.blur(); onToggleTouch(); }}
              aria-label={hud.touchControlsEnabled ? 'Disable phone touch controls' : 'Enable phone touch controls'} title="Phone controls">
              <Smartphone aria-hidden="true" size={17} />
            </button>
            <button type="button" className="hud-tool" onClick={(event) => { event.currentTarget.blur(); onToggleMute(); }} aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'} title="Mute (M)">
              {hud.muted ? <VolumeX aria-hidden="true" size={17} /> : <Volume2 aria-hidden="true" size={17} />}
            </button>
            <button type="button" className="hud-tool" onClick={(event) => { event.currentTarget.blur(); onPause(); }} aria-label="Pause game" title="Pause (Esc / Start)">
              <Pause aria-hidden="true" size={17} />
            </button>
          </div>
        </div>
      </header>

      <div className="hud-alerts">
        {hud.isBossWave && hud.bossName && (
          <div className="hud-boss hud-plate" data-testid="boss-hp-bar">
            <div><span>{hud.bossName}</span><span>{hud.bossHp}/{hud.bossMaxHp}</span></div>
            <div className="hud-boss-track"><div style={{ width: `${bossRatio * 100}%` }} /></div>
            {hud.bossStatusText && <p>{hud.bossStatusText}</p>}
          </div>
        )}
        {hud.objectiveTitle && hud.objectiveProgressText && (
          <div className="hud-objective hud-plate" data-testid="objective-hud">
            <span>{hud.objectiveTitle}</span> <strong>{hud.objectiveProgressText}</strong>
          </div>
        )}
        {hud.bannerText && <div className="hud-banner hud-plate">{hud.bannerText}</div>}
      </div>

      <div className="hud-status">
        {wearables.map((wearable, index) => <span key={wearable.id} data-testid={index === 0 ? 'hud-wearable' : `hud-wearable-${index + 1}`} title={wearable.passiveDesc} style={{ color: wearable.accentHex }}>R{index + 1} · {wearable.name}</span>)}
        <span className="hud-fate" title="Fate Shards available for relic rerolls">FATE {hud.fateShards}</span>
        {hud.freeRelicRerolls > 0 && <span className="hud-fate-free">FREE REROLL ×{hud.freeRelicRerolls}</span>}
        {hud.bansheeShieldReady && <span>VEIL READY</span>}
        {hud.jakshoStacks > 0 && <span>JAK x{hud.jakshoStacks}</span>}
        {hud.fonStacks > 0 && <span>FON x{hud.fonStacks}</span>}
        {hud.spellbladeReady && <span>FROST READY</span>}
        {(hud.mapId >= 3 || hud.saunfrdvUnlocked) && <span data-testid="hud-vp">VP {hud.violencePoints}/100</span>}
        {hud.mapId === 3 && !hud.saunfrdvUnlocked && <span>PARTS {hud.weaponParts}</span>}
        {hud.curseActive && <span className="text-rose-300">MARKED · TOUCH ICE PILLAR</span>}
        {hud.boosts.speedTimer > 0 && <span>SPD {Math.ceil(hud.boosts.speedTimer)}s</span>}
        {hud.boosts.rageTimer > 0 && <span>FURY {Math.ceil(hud.boosts.rageTimer)}s</span>}
        {hud.boosts.shieldTimer > 0 && <span>WARD {Math.ceil(hud.boosts.shieldTimer)}s</span>}
        {hud.rushStacks > 0 && <span>RUSH x{hud.rushStacks}</span>}
        {hud.combo >= 2 && <span>COMBO {hud.combo}x</span>}
        {hud.noHitScoreMult > 1.05 && <span>SCORE x{hud.noHitScoreMult.toFixed(1)}</span>}
      </div>

      {!hud.touchControlsEnabled && (
        <div className="hud-arsenal">
          {(hud.ownedWeapons.length > 1 || hud.saunfrdvUnlocked) && (
            <div className="hud-weapon-slots pointer-events-auto">
              {hud.ownedWeapons.map((id, index) => (
                <button key={id} type="button" className={`hud-slot ${id === hud.weaponId ? 'active' : ''}`}
                  onClick={(event) => { event.currentTarget.blur(); onSelectWeapon(id); }} aria-label={`Equip ${WEAPONS[id].name}`} title={`${WEAPONS[id].name} (${index + 1})`}>
                  <span>{index + 1}</span><WeaponIcon weaponId={id} className="w-5 h-5" />
                </button>
              ))}
              {hud.saunfrdvUnlocked && !hud.ownedWeapons.includes('saunfrdv') && (
                <button type="button" data-testid="hud-saunfrdv-slot" className={`hud-slot ${hud.weaponId === 'saunfrdv' ? 'active' : ''}`}
                  onClick={(event) => { event.currentTarget.blur(); onSelectWeapon('saunfrdv'); }} aria-label="Equip SaunFRDV" title="SaunFRDV (4)">
                  <span>4</span><WeaponIcon weaponId="saunfrdv" className="w-5 h-5" />
                </button>
              )}
            </div>
          )}
          <div className="hud-cooldowns hud-plate">
            <Cooldown label="J" ratio={hud.primaryCooldownRatio} color="#7dd3fc" />
            <Cooldown label="K" ratio={hud.secondaryCooldownRatio} color="#fbbf24" />
            <div data-testid="hud-parry"><Cooldown label="F" ratio={hud.parryCooldownRatio} color="#fde047" /></div>
            <Cooldown label={hud.maxDashCharges > 1 ? `DASH ${hud.dashCharges}` : 'DASH'} ratio={hud.dashCooldownRatio} color="#a5b4fc" />
          </div>
        </div>
      )}

      <div className={`hud-context ${hud.touchControlsEnabled ? 'hud-context-touch' : ''}`}>
        <div className="hud-context-tools pointer-events-auto">
          {hud.equippedWearables.includes('hollow_hound_reliquary') && !hud.touchControlsEnabled && <button type="button" className="hud-action hud-relic-ability" onClick={onUseRelicAbility} disabled={hud.relicAbilityCooldown > 0} title="Summon the Hollow Hound (B / R3)"><PawPrint size={14}/> {hud.relicAbilityCooldown > 0 ? `HOUND ${Math.ceil(hud.relicAbilityCooldown)}s` : 'SUMMON HOUND · B / R3'}</button>}
          <button type="button" className="hud-action" onClick={onOpenInventory} title="Open inventory"><Backpack size={14}/> INVENTORY</button>
        </div>
        {hud.nearbyPrompt && (
          <div className="hud-prompt hud-plate" data-testid="nearby-prompt">
            <div>
              <div className="hud-prompt-title" style={{ color: hud.nearbyPrompt.accentHex }}>{hud.nearbyPrompt.title}</div>
              <p>{hud.nearbyPrompt.subtitle}</p>
              {hud.nearbyPrompt.swapWarning && <p className="text-amber-300">{hud.nearbyPrompt.swapWarning}</p>}
            </div>
            {!hud.touchControlsEnabled && (
              <button type="button" className="hud-action pointer-events-auto" onClick={(event) => { event.currentTarget.blur(); onInteract(); }}>[E] {hud.nearbyPrompt.actionLabel}</button>
            )}
          </div>
        )}
        {!hud.touchControlsEnabled && hud.waveRewardState === 'claiming' && (
          <button type="button" className="hud-action hud-reroll pointer-events-auto" onClick={(event) => { event.currentTarget.blur(); onRerollRelics(); }}>
            REROLL RELICS · {hud.freeRelicRerolls > 0 ? `FREE ${hud.freeRelicRerolls}` : `${hud.fateShards} SHARDS`}
          </button>
        )}
        {!hud.touchControlsEnabled && (hud.waveRewardState === 'claiming' || hud.waveRewardState === 'ready') && (
          <button type="button" data-testid="next-wave-btn" className="hud-action pointer-events-auto" onClick={(event) => { event.currentTarget.blur(); onStartNextWave(); }}>
            {hud.wave >= hud.totalWavesInMap ? '[G] Summon Boss' : '[G] Start Next Wave'}
          </button>
        )}
      </div>
    </div>
  );
}
