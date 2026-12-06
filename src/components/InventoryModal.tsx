import { useMemo, useState } from 'react';
import { WEAPONS, WEARABLES, UPGRADE_TREE } from '../game/rules';
import type { HudSnapshot, UpgradeNodeId, WeaponId, WearableId } from '../game/types';
import { WeaponIcon } from './WeaponIcon';

type InventoryTab = 'weapons' | 'relics' | 'tomes' | 'summary';

interface InventoryModalProps {
  hud: HudSnapshot;
  canEditLoadout: boolean;
  onEquipRelic: (id: WearableId | null, slot: 0 | 1) => void;
  onClose: () => void;
}

const tabs: { id: InventoryTab; label: string }[] = [
  { id: 'weapons', label: 'Weapons' },
  { id: 'relics', label: 'Relics' },
  { id: 'tomes', label: 'Tomes' },
  { id: 'summary', label: 'Run Summary' },
];

export function InventoryModal({ hud, canEditLoadout, onEquipRelic, onClose }: InventoryModalProps) {
  const [tab, setTab] = useState<InventoryTab>('weapons');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>(hud.weaponId);
  const [selectedRelic, setSelectedRelic] = useState<WearableId | null>(hud.equippedRelics[0] ?? hud.ownedRelics[0] ?? null);
  const [selectedTome, setSelectedTome] = useState<UpgradeNodeId | null>(
    Object.keys(hud.activeUpgrades).find((id) => (hud.activeUpgrades[id as UpgradeNodeId] ?? 0) > 0) as UpgradeNodeId | undefined ?? null
  );

  const ownedTomes = useMemo(
    () => Object.entries(hud.activeUpgrades)
      .filter(([, rank]) => (rank ?? 0) > 0)
      .map(([id, rank]) => ({ id: id as UpgradeNodeId, rank: rank ?? 0 })),
    [hud.activeUpgrades]
  );

  const selectedWeaponSpec = WEAPONS[selectedWeapon];
  const selectedRelicSpec = selectedRelic ? WEARABLES[selectedRelic] : null;
  const selectedTomeSpec = selectedTome ? UPGRADE_TREE[selectedTome] : null;

  return (
    <div data-testid="inventory-modal" className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="inventory-title">
      <div className="ps1-panel flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden border-slate-500 text-slate-100">
        <header className="flex items-center justify-between border-b border-slate-700 px-4 py-3 sm:px-6">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-[0.28em] text-slate-500">Field record / run equipment</div>
            <h2 id="inventory-title" className="text-xl font-black uppercase tracking-[0.18em] text-amber-300">Inventory</h2>
          </div>
          <button type="button" className="ps1-button px-4 py-2 text-xs font-black uppercase tracking-widest text-slate-200" onClick={onClose}>Close [Esc]</button>
        </header>

        <nav className="flex flex-wrap gap-1 border-b border-slate-800 bg-slate-950/70 p-2" aria-label="Inventory categories">
          {tabs.map((entry) => (
            <button key={entry.id} type="button" onClick={() => setTab(entry.id)} className={`ps1-button px-3 py-2 text-[10px] font-black uppercase tracking-wider ${tab === entry.id ? 'border-amber-400 text-amber-200' : 'border-slate-700 text-slate-400'}`} aria-pressed={tab === entry.id}>
              {entry.label}
            </button>
          ))}
        </nav>

        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto p-3 sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] sm:p-4">
          {tab === 'weapons' && (
            <>
              <section className="min-h-0">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Owned weapons · {hud.ownedWeapons.length}/3 slots</div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {hud.ownedWeapons.map((id) => (
                    <button key={id} type="button" onClick={() => setSelectedWeapon(id)} className={`flex items-center gap-3 border p-3 text-left ${selectedWeapon === id ? 'border-amber-400 bg-amber-950/30' : 'border-slate-700 bg-slate-950/60'}`}>
                      <WeaponIcon weaponId={id} className="h-8 w-8 shrink-0" />
                      <span className="min-w-0"><span className="block truncate text-xs font-black uppercase text-slate-100">{WEAPONS[id].name}</span><span className="text-[10px] uppercase tracking-wider text-slate-500">{WEAPONS[id].roleHint}</span></span>
                      {hud.weaponId === id && <span className="ml-auto text-[9px] font-bold text-emerald-300">ACTIVE</span>}
                    </button>
                  ))}
                </div>
              </section>
              <section className="border border-slate-700 bg-slate-950/65 p-4">
                <div className="mb-2 flex items-center gap-3"><WeaponIcon weaponId={selectedWeapon} className="h-10 w-10" /><div><div className="text-[10px] uppercase tracking-widest text-slate-500">Weapon record</div><h3 className="text-lg font-black uppercase text-amber-200">{selectedWeaponSpec.name}</h3></div></div>
                <p className="mb-4 text-xs leading-relaxed text-slate-300">{selectedWeaponSpec.roleHint}</p>
                <div className="grid grid-cols-2 gap-2">
                  {[['Primary', selectedWeaponSpec.primary], ['Secondary', selectedWeaponSpec.secondary]].map(([label, move]) => {
                    const action = move as typeof selectedWeaponSpec.primary;
                    return <div key={label as string} className="border border-slate-800 bg-slate-900/70 p-3"><div className="text-[10px] font-black uppercase tracking-widest text-sky-300">{label as string}</div><div className="mt-1 text-sm font-bold text-slate-100">{action.name}</div><div className="mt-2 space-y-1 text-[10px] text-slate-400"><div>Damage: {action.damage} · {action.damageType}</div><div>Cooldown: {action.cooldown.toFixed(2)}s</div><div>Range: {action.range.toFixed(1)}u · Recovery: {action.recovery.toFixed(2)}s</div></div></div>;
                  })}
                </div>
              </section>
            </>
          )}

          {tab === 'relics' && (
            <>
              <section className="min-h-0">
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Relic loadout</div>
                <div className="mb-3 grid grid-cols-2 gap-2">
                  {([0, 1] as const).map((slot) => {
                    const id = hud.equippedRelics[slot];
                    return <div key={slot} className="border border-amber-700/70 bg-amber-950/20 p-3"><div className="text-[9px] font-bold uppercase tracking-widest text-amber-400">Slot {slot + 1}</div><div className="mt-1 min-h-8 text-xs font-black uppercase text-slate-100">{id ? WEARABLES[id].name : 'Empty'}</div><button type="button" disabled={!canEditLoadout} onClick={() => onEquipRelic(null, slot)} className="mt-2 w-full border border-slate-700 px-2 py-1 text-[9px] font-bold uppercase text-slate-400 disabled:opacity-40">Unequip</button></div>;
                  })}
                </div>
                <div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Stored relics · {hud.ownedRelics.length}</div>
                <div className="space-y-1.5">
                  {hud.ownedRelics.map((id) => (
                    <button key={id} type="button" onClick={() => setSelectedRelic(id)} className={`block w-full border p-2.5 text-left ${selectedRelic === id ? 'border-amber-400 bg-amber-950/30' : 'border-slate-700 bg-slate-950/60'}`}><span className="block text-xs font-bold uppercase text-slate-100">{WEARABLES[id].name}</span><span className="text-[10px] text-slate-500">{WEARABLES[id].shortDesc}</span></button>
                  ))}
                  {hud.ownedRelics.length === 0 && <p className="border border-dashed border-slate-700 p-4 text-xs text-slate-500">No relics recovered yet.</p>}
                </div>
                {!canEditLoadout && <p className="mt-3 text-[10px] uppercase leading-relaxed text-amber-300">Loadout changes are available between waves, at reward pedestals or safe shrines.</p>}
              </section>
              <section className="border border-slate-700 bg-slate-950/65 p-4">
                {selectedRelicSpec ? <>
                  <div className="mb-3 flex items-center gap-3"><div className="h-10 w-10 border-2" style={{ borderColor: selectedRelicSpec.accentHex, background: `${selectedRelicSpec.accentHex}33`, boxShadow: `inset 0 0 12px ${selectedRelicSpec.accentHex}55` }} /><div><div className="text-[10px] uppercase tracking-widest text-slate-500">Relic record</div><h3 className="text-lg font-black uppercase text-amber-200">{selectedRelicSpec.name}</h3></div></div>
                  <p className="text-xs leading-relaxed text-slate-300">{selectedRelicSpec.passiveDesc}</p>
                  <div className="mt-3 border-t border-slate-800 pt-3 text-xs text-slate-400">{selectedRelicSpec.shortDesc}<div className="mt-1">Armor: {Math.round(selectedRelicSpec.armorPct * 100)}% · Magic Resist: {Math.round(selectedRelicSpec.mrPct * 100)}%</div><div className="mt-1">Equipped: {hud.equippedRelics.includes(selectedRelic as WearableId) ? 'Yes' : 'No'}</div></div>
                  <div className="mt-4 grid grid-cols-2 gap-2"><button type="button" disabled={!canEditLoadout} onClick={() => onEquipRelic(selectedRelic, 0)} className="ps1-button py-2 text-[10px] font-black uppercase text-amber-200 disabled:opacity-40">Equip Slot I</button><button type="button" disabled={!canEditLoadout} onClick={() => onEquipRelic(selectedRelic, 1)} className="ps1-button py-2 text-[10px] font-black uppercase text-amber-200 disabled:opacity-40">Equip Slot II</button></div>
                </> : <p className="text-xs text-slate-500">Select a relic to inspect its effect and loadout restrictions.</p>}
              </section>
            </>
          )}

          {tab === 'tomes' && (
            <>
              <section className="min-h-0"><div className="mb-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">Acquired tomes</div><div className="space-y-1.5">{ownedTomes.map(({ id, rank }) => <button key={id} type="button" onClick={() => setSelectedTome(id)} className={`block w-full border p-2.5 text-left ${selectedTome === id ? 'border-amber-400 bg-amber-950/30' : 'border-slate-700 bg-slate-950/60'}`}><span className="block text-xs font-bold uppercase text-slate-100">{UPGRADE_TREE[id].name}</span><span className="text-[10px] text-slate-500">Rank {rank}</span></button>)}{ownedTomes.length === 0 && <p className="border border-dashed border-slate-700 p-4 text-xs text-slate-500">No tomes learned yet.</p>}</div></section>
              <section className="border border-slate-700 bg-slate-950/65 p-4">{selectedTomeSpec ? <><div className="text-[10px] uppercase tracking-widest text-slate-500">Tome record</div><h3 className="mt-1 text-lg font-black uppercase text-amber-200">{selectedTomeSpec.name}</h3><p className="mt-3 text-xs leading-relaxed text-slate-300">{selectedTomeSpec.desc}</p><div className="mt-4 border-t border-slate-800 pt-3 text-xs text-slate-400">Current rank: {hud.activeUpgrades[selectedTome as UpgradeNodeId] ?? 0} · Category: {selectedTomeSpec.category}</div></> : <p className="text-xs text-slate-500">Select an acquired tome to inspect its current effect.</p>}</section>
            </>
          )}

          {tab === 'summary' && (
            <div className="col-span-full grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
              {[
                ['Health', `${hud.hp}/${hud.maxHp}`], ['Armor', `${Math.round(hud.armorPct * 100)}%`], ['Magic Resist', `${Math.round(hud.mrPct * 100)}%`], ['Fate Shards', `${hud.fateShards}`], ['Relic Rerolls', `${hud.freeRelicRerolls} free`], ['Weapons', `${hud.ownedWeapons.length}/3`], ['Relics', `${hud.ownedRelics.length} owned / 2 equipped`], ['Tomes', `${ownedTomes.length} learned`], ['Kills', `${hud.kills}`], ['Score', `${hud.score}`], ['Wave', `${hud.mapId}-${hud.wave}`], ['No-hit streak', `${hud.noHitKills}`],
              ].map(([label, value]) => <div key={label} className="border border-slate-700 bg-slate-950/65 p-3"><div className="text-[9px] font-bold uppercase tracking-widest text-slate-500">{label}</div><div className="mt-1 text-lg font-black tabular-nums text-slate-100">{value}</div></div>)}
              <div className="col-span-full mt-2 border border-slate-700 bg-slate-950/65 p-3"><div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Active build modifiers</div><div className="mt-2 flex flex-wrap gap-2">{ownedTomes.map(({ id, rank }) => <span key={id} className="border border-purple-800 bg-purple-950/30 px-2 py-1 text-[10px] text-purple-200">{UPGRADE_TREE[id].name} R{rank}</span>)}{ownedTomes.length === 0 && <span className="text-xs text-slate-500">No tome modifiers.</span>}</div></div>
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 bg-slate-950/75 px-4 py-2 text-[9px] font-bold uppercase tracking-wider text-slate-500"><span>Nightfall field inventory · low-resolution record</span><span>{canEditLoadout ? 'Loadout changes permitted' : 'Loadout locked during active combat'}</span></footer>
      </div>
    </div>
  );
}
