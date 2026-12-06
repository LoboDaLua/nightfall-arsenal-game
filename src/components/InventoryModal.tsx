import { useEffect, useMemo, useState } from 'react';
import { BookOpen, BarChart3, Shield, Sword, X } from 'lucide-react';
import { UPGRADE_TREE, WEAPONS, WEARABLES, isLoadoutChangeAllowed } from '../game/rules';
import type { HudSnapshot, WeaponId, WearableId } from '../game/types';

type InventoryTab = 'weapons' | 'relics' | 'tomes' | 'summary';

interface InventoryModalProps {
  hud: HudSnapshot;
  onClose: () => void;
  onEquipWeapon: (id: WeaponId, slot: 0 | 1 | 2) => void;
  onEquipRelic: (id: WearableId, slot: 0 | 1) => void;
}

export function InventoryModal({ hud, onClose, onEquipWeapon, onEquipRelic }: InventoryModalProps) {
  const [tab, setTab] = useState<InventoryTab>('weapons');
  const safeWindow = isLoadoutChangeAllowed(hud.waveRewardState);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);
  const weapons = useMemo(() => hud.collectedWeapons.map((id) => WEAPONS[id]).filter(Boolean), [hud.collectedWeapons]);
  const relics = useMemo(() => hud.ownedWearables.map((id) => WEARABLES[id]).filter(Boolean), [hud.ownedWearables]);
  const tomes = useMemo(() => Object.values(UPGRADE_TREE).filter((tome) => (hud.activeUpgrades[tome.id] ?? 0) > 0), [hud.activeUpgrades]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#030407]/90 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="inventory-title">
      <section className="inventory-shell w-full max-w-5xl max-h-[92vh] flex flex-col" data-gamepad-title>
        <header className="inventory-header">
          <div>
            <p className="inventory-kicker">FIELD RECORD · CURRENT RUN</p>
            <h2 id="inventory-title">Inventory</h2>
            <p className="inventory-subtitle">Weapons, relics and learned tomes</p>
          </div>
          <button type="button" className="inventory-close" onClick={onClose} aria-label="Close inventory"><X size={20}/></button>
        </header>
        <nav className="inventory-tabs" aria-label="Inventory categories">
          <button type="button" className={tab === 'weapons' ? 'active' : ''} onClick={() => setTab('weapons')}><Sword size={15}/> Weapons <span>{hud.collectedWeapons.length}</span></button>
          <button type="button" className={tab === 'relics' ? 'active' : ''} onClick={() => setTab('relics')}><Shield size={15}/> Relics <span>{hud.ownedWearables.length}</span></button>
          <button type="button" className={tab === 'tomes' ? 'active' : ''} onClick={() => setTab('tomes')}><BookOpen size={15}/> Tomes <span>{tomes.length}</span></button>
          <button type="button" className={tab === 'summary' ? 'active' : ''} onClick={() => setTab('summary')}><BarChart3 size={15}/> Run</button>
        </nav>
        <div className="inventory-content">
          {tab === 'weapons' && (
            <>
              <div className="inventory-section-heading"><h3>Weapon loadout</h3><span>3 active slots</span></div>
              <div className="inventory-loadout-grid">
                {[0, 1, 2].map((slot) => {
                  const id = hud.ownedWeapons[slot];
                  return <div className="inventory-loadout-slot" key={slot}><span>SLOT {slot + 1}</span><strong>{id ? WEAPONS[id].name : 'EMPTY'}</strong><small>{id ? WEAPONS[id].roleHint : 'No weapon equipped'}</small></div>;
                })}
              </div>
              {!safeWindow && <p className="inventory-lock-note">Loadout changes are available between waves and at safe shrines.</p>}
              <div className="inventory-card-grid">
                {weapons.map((weapon) => {
                  const equippedSlot = hud.ownedWeapons.indexOf(weapon.id);
                  return <article className={`inventory-card ${equippedSlot >= 0 ? 'equipped' : ''}`} key={weapon.id}>
                    <div className="inventory-card-top"><span className="inventory-item-type">TIER {weapon.tier} · {weapon.damageType.toUpperCase()}</span>{equippedSlot >= 0 && <b>ACTIVE · {equippedSlot + 1}</b>}</div>
                    <h4>{weapon.name}</h4>
                    <p>{weapon.roleHint}</p>
                    <div className="inventory-detail"><span>PRIMARY</span>{weapon.primary.name} · {weapon.primary.damage} damage · {weapon.primary.cooldown.toFixed(2)}s cooldown · {weapon.primary.range.toFixed(1)} range</div>
                    <div className="inventory-detail"><span>SECONDARY</span>{weapon.secondary.name} · {weapon.secondary.damage} damage · {weapon.secondary.cooldown.toFixed(2)}s cooldown · {weapon.secondary.range.toFixed(1)} range</div>
                    <div className="inventory-card-actions">
                      {[0, 1, 2].map((slot) => <button key={slot} type="button" disabled={!safeWindow || equippedSlot === slot} onClick={() => onEquipWeapon(weapon.id, slot as 0 | 1 | 2)}>{equippedSlot === slot ? `IN SLOT ${slot + 1}` : `EQUIP ${slot + 1}`}</button>)}
                    </div>
                  </article>;
                })}
                {hud.saunfrdvUnlocked && <article className="inventory-card equipped"><div className="inventory-card-top"><span className="inventory-item-type">EXECUTION WEAPON</span><b>UNLOCKED</b></div><h4>SaunFRDV</h4><p>Final execution armament</p><div className="inventory-card-actions"><button type="button" onClick={() => onEquipWeapon('saunfrdv', 0)}>EQUIP</button></div></article>}
              </div>
            </>
          )}
          {tab === 'relics' && (
            <>
              <div className="inventory-section-heading"><h3>Relic loadout</h3><span>2 active slots</span></div>
              <div className="inventory-loadout-grid relic-slots">
                {[0, 1].map((slot) => {
                  const id = hud.equippedWearables[slot];
                  return <div className="inventory-loadout-slot" key={slot}><span>RELIC SLOT {slot + 1}</span><strong>{id ? WEARABLES[id].name : 'EMPTY'}</strong><small>{id ? WEARABLES[id].passiveDesc : 'Choose a collected relic'}</small></div>;
                })}
              </div>
              {!safeWindow && <p className="inventory-lock-note">Relics can only be changed between waves and at safe shrines.</p>}
              <div className="inventory-card-grid">
                {relics.map((relic) => {
                  const equippedSlot = hud.equippedWearables.indexOf(relic.id);
                  return <article className={`inventory-card ${equippedSlot >= 0 ? 'equipped' : ''}`} key={relic.id}>
                    <div className="inventory-card-top"><span className="inventory-item-type">RELIC</span>{equippedSlot >= 0 && <b>ACTIVE · {equippedSlot + 1}</b>}</div>
                    <h4 style={{ color: relic.accentHex }}>{relic.name}</h4>
                    <p>{relic.shortDesc}</p>
                    <div className="inventory-detail"><span>PASSIVE</span>{relic.passiveDesc}</div>
                    <div className="inventory-detail"><span>DEFENCE</span>+{Math.round(relic.armorPct * 100)}% armor · +{Math.round(relic.mrPct * 100)}% magic resistance</div>
                    <div className="inventory-card-actions">
                      {[0, 1].map((slot) => <button key={slot} type="button" disabled={!safeWindow || equippedSlot === slot} onClick={() => onEquipRelic(relic.id, slot as 0 | 1)}>{equippedSlot === slot ? `IN SLOT ${slot + 1}` : `EQUIP ${slot + 1}`}</button>)}
                    </div>
                  </article>;
                })}
                {relics.length === 0 && <p className="inventory-empty">No relics collected.</p>}
              </div>
            </>
          )}
          {tab === 'tomes' && (
            <>
              <div className="inventory-section-heading"><h3>Learned tomes</h3><span>Ranked upgrades</span></div>
              <div className="inventory-card-grid">
                {tomes.map((tome) => <article className="inventory-card tome-card" key={tome.id}>
                  <div className="inventory-card-top"><span className="inventory-item-type">{tome.category.toUpperCase()} TOME</span><b>RANK {hud.activeUpgrades[tome.id]}/{tome.maxRank}</b></div>
                  <h4 style={{ color: tome.accentHex }}>{tome.name}</h4>
                  <p>{tome.desc}</p>
                  <div className="inventory-detail"><span>NEXT RANK</span>{(hud.activeUpgrades[tome.id] ?? 0) >= tome.maxRank ? 'Mastered' : `Rank ${(hud.activeUpgrades[tome.id] ?? 0) + 1} available from a future tome reward`}</div>
                  <div className="inventory-rank-track"><i style={{ width: `${((hud.activeUpgrades[tome.id] ?? 0) / tome.maxRank) * 100}%` }}/></div>
                </article>)}
                {tomes.length === 0 && <p className="inventory-empty">No tomes learned.</p>}
              </div>
            </>
          )}
          {tab === 'summary' && (
            <>
              <div className="inventory-section-heading"><h3>Run summary</h3><span>Current build</span></div>
              <p className="inventory-summary-copy">{hud.mapName} · {hud.mapSubtitle}</p>
              <div className="inventory-summary-grid">
                <article><span>HEALTH</span><strong>{Math.ceil(hud.hp)} / {hud.maxHp}</strong><small>{hud.shieldHp > 0 ? `${Math.ceil(hud.shieldHp)} shield` : 'No active shield'}</small></article>
                <article><span>DEFENCE</span><strong>{Math.round(hud.armorPct * 100)}% ARM</strong><small>{Math.round(hud.mrPct * 100)}% magic resist</small></article>
                <article><span>LOADOUT</span><strong>{hud.ownedWeapons.length} / 3 weapons</strong><small>{hud.equippedWearables.length} / 2 relics equipped</small></article>
                <article><span>UPGRADES</span><strong>{tomes.length} tomes</strong><small>{Object.values(hud.activeUpgrades).reduce((sum, rank) => sum + (rank ?? 0), 0)} total ranks</small></article>
                <article><span>RESOURCES</span><strong>{hud.fateShards} Fate Shards</strong><small>{hud.freeRelicRerolls} free relic rerolls</small></article>
                <article><span>PROGRESS</span><strong>MAP {hud.mapId} · WAVE {hud.wave}</strong><small>{hud.kills} kills · {hud.score.toLocaleString()} score</small></article>
              </div>
              <div className="inventory-section-heading inventory-summary-heading"><h3>Active relic effects</h3><span>Two slots maximum</span></div>
              <div className="inventory-card-grid">
                {hud.equippedWearables.map((id, index) => {
                  const relic = WEARABLES[id];
                  return <article className="inventory-card equipped" key={id}><div className="inventory-card-top"><span className="inventory-item-type">RELIC SLOT {index + 1}</span><b>ACTIVE</b></div><h4 style={{ color: relic.accentHex }}>{relic.name}</h4><p>{relic.passiveDesc}</p></article>;
                })}
                {!hud.equippedWearables.length && <p className="inventory-empty">No relic effects active.</p>}
              </div>
            </>
          )}
        </div>
        <footer className="inventory-footer"><span>{safeWindow ? 'LOADOUT CHANGES UNLOCKED' : 'VIEW ONLY · COMBAT ACTIVE'}</span><span>FATE SHARDS: {hud.fateShards}</span><button type="button" onClick={onClose}>CLOSE · ESC</button></footer>
      </section>
    </div>
  );
}
