import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_RADIUS,
  BASE_PLAYER_DASH_COOLDOWN,
  BASE_PLAYER_MAX_HP,
  ENEMY_ARCHETYPES,
  MAPS,
  MAX_ATTACK_TOKENS,
  MAX_EQUIPPED_WEAPONS,
  PLAYER_INCOMING_DAMAGE_MULT,
  PLAYER_RESIST_CAP,
  UPGRADE_TREE,
  WEAPONS,
  WEARABLES,
  buildWavePlan,
  clampDt,
  clampToArena,
  computeEnemyDamage,
  computeOffscreenSpawnPoint,
  computePlayerDamageTaken,
  computePlayerResistances,
  computeRunStats,
  computeSnapVelocity,
  distancePointToSegment2D,
  generateBossShrineChoices,
  generateWaveRewardPedestals,
  computePlayerMods,
  isPointInCone,
  rollChestPotions,
  rollEnemyDrops,
} from './rules';

test('clampDt caps large spikes at 0.05s and rejects negatives', () => {
  assert.equal(clampDt(0.016), 0.016);
  assert.equal(clampDt(0.45), 0.05);
  assert.equal(clampDt(-0.2), 0);
  assert.equal(clampDt(Number.NaN), 0);
});

test('weapons and wearables exist with distinct moves & damage types', () => {
  const ids = Object.keys(WEAPONS);
  assert.equal(ids.length, 55);
  assert.ok(WEAPONS.saunfrdv);
  assert.equal(WEAPONS.saunfrdv.damageType, 'true');
  for (const id of ids) {
    const w = WEAPONS[id as keyof typeof WEAPONS];
    assert.ok(w.primary.name.length > 0);
    assert.ok(w.secondary.name.length > 0);
    assert.notEqual(w.primary.name, w.secondary.name);
    assert.ok(['physical', 'magic', 'hybrid', 'true'].includes(w.damageType));
  }
  assert.equal(WEAPONS.grimoire.damageType, 'magic');
  assert.equal(WEAPONS.void_orb.damageType, 'magic');
  assert.equal(WEAPONS.frostbrand.damageType, 'hybrid');
  assert.equal(WEAPONS.sword.damageType, 'physical');
  for (const id of ['blackwake_bell', 'oathbreaker_pike', 'penitents_chain', 'wyrmglass_mortar', 'coffin_nail_crossbow'] as const) {
    assert.ok(WEAPONS[id]);
  }
  for (const id of ['hollow_hound_reliquary', 'folded_map_elsewhere', 'wardens_shard', 'witchglass_lens', 'bell_last_door'] as const) {
    assert.ok(WEARABLES[id]);
  }
  for (const id of ['t_afterimages', 't_pack', 't_fractures', 't_counter_rites', 't_convergence'] as const) {
    assert.ok(UPGRADE_TREE[id]);
  }

  const wearableIds = Object.keys(WEARABLES);
  assert.equal(wearableIds.length, 46);
  assert.equal(Object.keys(UPGRADE_TREE).length, 49);
  for (const wId of wearableIds) {
    const item = WEARABLES[wId as keyof typeof WEARABLES];
    assert.ok(item.armorPct <= PLAYER_RESIST_CAP);
    assert.ok(item.mrPct <= PLAYER_RESIST_CAP);
  }
});

test('new relics and tomes apply bonuses together without exceeding resistance caps', () => {
  const base = computeRunStats({});
  assert.equal(computeRunStats({}, 0, 'pilgrim_charm').maxHp, base.maxHp + 10);
  assert.equal(computeRunStats({}, 0, 'ritual_ash').potionHealTotal, Math.round(base.potionHealTotal * 1.1));
  assert.equal(computeRunStats({}, 0, 'rime_shroud').moveSpeed, base.moveSpeed * 1.08);
  assert.equal(computeRunStats({}, 0, 'hellbound_idol').cooldownMult, 0.92);
  const combined = computeRunStats({ w_ritual_haste: 2, w_phantom_stride: 2, c_tempered: 2, c_blood_script: 2 }, 0, 'hellbound_idol');
  assert.equal(combined.cooldownMult, 0.92 * 0.9);
  assert.equal(combined.moveSpeed, base.moveSpeed * 1.12);
  assert.equal(combined.armorPct, 0.2);
  assert.equal(combined.mrPct, 0.2);
  assert.equal(combined.potionHealTotal, Math.round(base.potionHealTotal * 1.24));
  assert.equal(combined.healAmp, 1);
  assert.equal(computeRunStats({ c_tempered: 2 }, 0, 'jaksho', 0, 8).armorPct, PLAYER_RESIST_CAP);
  assert.equal(computePlayerResistances('slag_crown').mrPct, 0.1);

  const twoRelics = computeRunStats({}, 0, ['gravewalker_boots', 'rime_shroud']);
  assert.ok(Math.abs(twoRelics.moveSpeed - base.moveSpeed * 1.22) < 1e-9);
  assert.equal(computePlayerResistances(['iron_maiden_plate', 'obsidian_heart']).armorPct, PLAYER_RESIST_CAP);
  assert.equal(computeRunStats({}, 0, ['pilgrim_charm', 'ritual_bone']).maxHp, base.maxHp + 25);
});

test('realm relics and the graveward tome apply their advertised bonuses', () => {
  const base = computeRunStats({});
  assert.equal(computeRunStats({}, 0, 'ritual_bone').maxHp, base.maxHp + 15);
  assert.equal(computeRunStats({ c_graveward: 2 }).maxHp, base.maxHp + 40);
  assert.equal(computeRunStats({}, 0, 'limbo_lantern').moveSpeed, base.moveSpeed * 1.1);
  assert.equal(computeRunStats({}, 0, 'traitors_mirror').cooldownMult, 0.9);
  assert.equal(computeRunStats({}, 0, 'abyssal_seal').potionHealTotal, Math.round(base.potionHealTotal * 1.2));
  assert.equal(computePlayerResistances('forge_heart').armorPct, 0.2);
});

test('all 5 campaign maps and boss progressions match the 5-map overhaul', () => {
  assert.equal(Object.keys(MAPS).length, 5);
  assert.equal(MAPS[1].name, 'Ritual Grounds');
  assert.equal(MAPS[1].bossKind, 'boss_hellhound');
  assert.equal(MAPS[2].name, 'Limbo');
  assert.equal(MAPS[2].bossKind, 'boss_guardian');
  assert.equal(MAPS[3].name, 'Violence');
  assert.equal(MAPS[3].bossKind, 'boss_dragon');
  assert.equal(MAPS[4].name, 'Treachery');
  assert.equal(MAPS[4].bossKind, 'boss_cain');
  assert.equal(MAPS[5].name, 'The Awakening');
  assert.equal(MAPS[5].isBossOnly, true);
  assert.equal(MAPS[5].bossKind, 'boss_satan');

  assert.ok(MAPS[4].enemyHpMult > MAPS[3].enemyHpMult);
  assert.ok(MAPS[3].enemyHpMult > MAPS[2].enemyHpMult);
  assert.ok(MAPS[2].enemyHpMult > MAPS[1].enemyHpMult);

  assert.ok(ENEMY_ARCHETYPES.boss_dragon.hasWeakPoint);
  assert.ok(ENEMY_ARCHETYPES.boss_cain.hasWeakPoint);
  assert.ok(ENEMY_ARCHETYPES.stone_construct.armor > ENEMY_ARCHETYPES.stone_construct.magicResist);
  assert.ok(ENEMY_ARCHETYPES.bitter_spirit.magicResist > ENEMY_ARCHETYPES.bitter_spirit.armor);
});

test('enemies never drop gold or weapons; potions stay rare and Map 3/4 drop fragments/shards', () => {
  const drop = rollEnemyDrops('cultist', () => 0.01, 1);
  assert.ok(!('dropGoldAmount' in drop));
  assert.ok(!('dropWeapon' in drop));
  assert.equal(drop.extraPickup, 'potion');

  const partDrop = rollEnemyDrops('scolopendra', () => 0.15, 3);
  assert.equal(partDrop.extraPickup, 'weapon_part');

  const shardDrop = rollEnemyDrops('frost_undead', () => 0.15, 4);
  assert.equal(shardDrop.extraPickup, 'soul_shard');

  const miss = rollEnemyDrops('cultist', () => 0.99, 1);
  assert.equal(miss.extraPickup, null);

  assert.equal(rollChestPotions(0, () => 0.1), 3);
  assert.equal(rollChestPotions(0, () => 0.5), 2);
  assert.equal(rollChestPotions(0, () => 0.9), 1);
});

test('player Armor and Magic Resist clamp strictly at 45% cap and Spirit Visage amplifies heals', () => {
  const capRes = computePlayerResistances('jaksho', 0, 12);
  assert.equal(capRes.armorPct, 0.42);
  assert.equal(capRes.mrPct, 0.42);

  const fonRes = computePlayerResistances('force_of_nature', 4, 0);
  assert.equal(fonRes.armorPct, 0);
  assert.equal(fonRes.mrPct, 0.45);

  const baseStats = computeRunStats({});
  const visageStats = computeRunStats({}, 0, 'spirit_visage');
  assert.equal(visageStats.maxHp, BASE_PLAYER_MAX_HP + 25);
  assert.ok(visageStats.potionHealTotal > baseStats.potionHealTotal);
});

test('wave reward pedestals exclude story-locked SaunFRDV and boss shrines offer character upgrades', () => {
  const pedestals = generateWaveRewardPedestals(
    4,
    5,
    ['sword', 'pistol'],
    'thornmail',
    { w_twin_arc: 1 },
    () => 0.4
  );
  assert.ok(pedestals.length >= 5 && pedestals.length <= 7);
  assert.ok(pedestals.some((p) => p.kind === 'wearable'));
  assert.ok(pedestals.filter((p) => p.kind === 'upgrade').length >= 2);
  for (const p of pedestals) {
    if (p.kind === 'weapon') {
      assert.notEqual(p.weaponId, 'saunfrdv');
      assert.notEqual(p.weaponId, 'sword');
      assert.notEqual(p.weaponId, 'pistol');
    } else if (p.kind === 'wearable') {
      assert.notEqual(p.wearableId, 'thornmail');
    } else {
      assert.ok(UPGRADE_TREE[p.upgradeId]);
    }
  }
  const keys = pedestals.map((p) => JSON.stringify(p));
  assert.equal(new Set(keys).size, keys.length);

  const twoSlotPedestals = generateWaveRewardPedestals(
    1,
    1,
    ['sword'],
    ['pilgrim_charm', 'ritual_bone'],
    {},
    () => 0.4,
    ['pilgrim_charm', 'ritual_bone', 'gravewalker_boots']
  );
  const relicOffers = twoSlotPedestals.filter((p) => p.kind === 'wearable');
  assert.equal(relicOffers.length, 2);
  for (const relic of relicOffers) {
    if (relic.kind === 'wearable') {
      assert.ok(!['pilgrim_charm', 'ritual_bone', 'gravewalker_boots'].includes(relic.wearableId));
    }
  }

  const shrines = generateBossShrineChoices({ c_phantom_dash: 1 }, () => 0.4);
  assert.equal(shrines.length, 4);
  for (const s of shrines) {
    assert.equal(UPGRADE_TREE[s].category, 'character');
  }

  assert.equal(MAX_EQUIPPED_WEAPONS, 3);
  assert.ok(MAX_ATTACK_TOKENS >= 8);
  assert.equal(BASE_PLAYER_DASH_COOLDOWN, 1.84);
});

test('LoL armor vs magic resist mitigation and weak-point crits work accurately', () => {
  const physHit = computeEnemyDamage({
    baseDamage: 100,
    damageType: 'physical',
    enemyKind: 'obsidian_sentinel',
    enemyFacing: 0,
    enemyX: 0,
    enemyZ: 0,
    hitOriginX: 0,
    hitOriginZ: 4,
    coreExposed: false,
  });
  const magicHit = computeEnemyDamage({
    baseDamage: 100,
    damageType: 'magic',
    enemyKind: 'obsidian_sentinel',
    enemyFacing: 0,
    enemyX: 0,
    enemyZ: 0,
    hitOriginX: 0,
    hitOriginZ: 4,
    coreExposed: false,
  });
  assert.equal(physHit.isArmored, true);
  assert.ok(magicHit.damage > physHit.damage);

  const dragonHeartHit = computeEnemyDamage({
    baseDamage: 50,
    damageType: 'physical',
    enemyKind: 'boss_dragon',
    enemyFacing: 0,
    enemyX: 0,
    enemyZ: 0,
    hitOriginX: 0,
    hitOriginZ: 4,
    coreExposed: true,
  });
  assert.equal(dragonHeartHit.isWeakPoint, true);
  assert.ok(dragonHeartHit.damage >= 100);
});

test('player damage mitigation, geometry, and new 5-map wave rosters behave accurately', () => {
  assert.equal(PLAYER_INCOMING_DAMAGE_MULT, 1.5);
  assert.equal(computePlayerDamageTaken(30, false, false, 'physical', 0, 0).damage, 45);
  assert.equal(computePlayerDamageTaken(30, false, false, 'physical', 0.4, 0).damage, 27);
  assert.equal(computePlayerDamageTaken(30, true, false, 'physical', 0, 0).damage, 9);

  const v = computeSnapVelocity(1, 0, 0, 0, 10, 0.04);
  assert.ok(v.x > 6.5);
  const clamped = clampToArena({ x: 40, z: 0 }, 0.65, ARENA_RADIUS);
  assert.ok(Math.hypot(clamped.x, clamped.z) <= ARENA_RADIUS - 0.65 + 1e-6);

  assert.equal(isPointInCone(0, 0, 0, 0, 2.5, 0.6, 3.0, Math.PI * 0.5), true);
  assert.ok(distancePointToSegment2D(2, 0.5, 0, 0, 5, 0) <= 0.51);

  assert.ok(buildWavePlan(1, 1).pool.includes('rat_swarm'));
  assert.ok(buildWavePlan(1, 2).pool.includes('dire_capybara'));
  assert.ok(buildWavePlan(1, 4).pool.includes('panther'));
  assert.ok(buildWavePlan(1, 5).pool.includes('tempter'));

  assert.ok(buildWavePlan(2, 1).pool.includes('cult_spirit'));
  assert.ok(buildWavePlan(2, 3).pool.includes('stone_construct'));
  assert.ok(buildWavePlan(3, 1).pool.includes('scolopendra'));
  assert.ok(buildWavePlan(4, 2).pool.includes('scolopendra'));
  assert.ok(buildWavePlan(3, 4).pool.includes('demon_tyrant'));
  assert.ok(buildWavePlan(4, 3).pool.includes('wailing_shade'));
  assert.ok(buildWavePlan(4, 5).pool.includes('oathbreaker'));

  const spawn = computeOffscreenSpawnPoint(0, 0, 0.5);
  assert.ok(Math.hypot(spawn.x, spawn.z) >= 22);
});

test('newer creature attack ranges and ranged flags stay tight and authentic', () => {
  assert.ok(ENEMY_ARCHETYPES.plague_frog.attackRange <= 4.5);
  assert.ok(ENEMY_ARCHETYPES.crow_flock.attackRange <= 5.5);
  assert.ok(ENEMY_ARCHETYPES.rat_swarm.attackRange <= 2.2);
  assert.ok(ENEMY_ARCHETYPES.scorpion.attackRange <= 2.5);
  assert.ok(ENEMY_ARCHETYPES.alligator.attackRange <= 2.6);
  assert.ok(ENEMY_ARCHETYPES.dire_capybara.attackRange <= 2.4);
  assert.ok(ENEMY_ARCHETYPES.scolopendra.attackRange <= 3.5);
  assert.equal(ENEMY_ARCHETYPES.scolopendra.isRanged, false);
  assert.ok(ENEMY_ARCHETYPES.stone_construct.attackRange <= 3.3);
  assert.equal(ENEMY_ARCHETYPES.bone_construct.isRanged, true);
  assert.equal(ENEMY_ARCHETYPES.frost_traitor.isRanged, true);
  assert.ok(ENEMY_ARCHETYPES.possessed_deer.attackRange <= 6.8);
  assert.ok(ENEMY_ARCHETYPES.wild_boar.attackRange <= 7.0);
});


test('expanded content: variants reuse a core behavior and relics/tomes stay valid', () => {
  assert.ok(Object.keys(WEAPONS).length >= 48);
  assert.ok(Object.keys(WEARABLES).length >= 40);
  assert.ok(Object.keys(UPGRADE_TREE).length >= 40);
  for (const w of Object.values(WEAPONS)) {
    if (w.behavior) assert.equal(WEAPONS[w.behavior].behavior, undefined);
  }
  for (const node of Object.values(UPGRADE_TREE)) {
    for (const req of node.requires) assert.ok(UPGRADE_TREE[req], `${node.id} requires ${req}`);
  }
  const seen = new Set<string>();
  for (let i = 0; i < 40; i++) {
    for (const p of generateWaveRewardPedestals(2, 3, ['sword'], null, {})) {
      seen.add(p.kind === 'weapon' ? p.weaponId : p.kind === 'wearable' ? p.wearableId : p.upgradeId);
    }
  }
  assert.ok(seen.size >= 30, `only ${seen.size} distinct rewards offered`);
});

test('relic and tome modifiers feed stats and respect the resist cap', () => {
  assert.equal(computePlayerMods({}, 'vampire_fang').lifesteal, 0.04);
  assert.equal(computePlayerMods({ w_vampiric: 2 }, 'vampire_fang').lifesteal, 0.09);
  assert.ok(computeRunStats({}, 0, 'glass_idol').maxHp < computeRunStats({}).maxHp);
  assert.ok(computeRunStats({}, 0, 'gravewalker_boots').moveSpeed > computeRunStats({}).moveSpeed);
  const tanky = computeRunStats({ c_ironhide: 3, c_warding: 3, c_tempered: 3 }, 0, 'iron_maiden_plate');
  assert.equal(tanky.armorPct, PLAYER_RESIST_CAP);
  assert.ok(tanky.mrPct <= PLAYER_RESIST_CAP);
});
