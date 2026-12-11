import { BOT_NAMES, DIALOGUE_TEMPLATES, ROLES, ROLE_ORDER, defaultRoleCounts, formatDialogue } from '../data/roles';
import type {
  DeathCause,
  Difficulty,
  GameConfig,
  GameState,
  LogEntry,
  NightAction,
  NightWhisper,
  NightWhisperCommand,
  PlayerDialogueAction,
  RoleId,
  Seat,
  SeatAnimInfo,
} from '../types/game';

export function createDefaultConfig(): GameConfig {
  return {
    playerCount: 8,
    roleCounts: defaultRoleCounts(8),
    playerRole: 'RANDOM',
    globalDifficulty: 'normal',
    perBotDifficulty: Array.from({ length: 23 }, () => 'normal'),
    roleDifficulty: {},
  };
}

export function sumRoleCounts(counts: Record<RoleId, number>): number {
  return ROLE_ORDER.reduce((sum, role) => sum + (counts[role] || 0), 0);
}

function makeId(): string {
  return Math.random().toString(36).slice(2, 9);
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function isSyndicate(seat: Pick<Seat, 'role' | 'alliedWithMafia'>): boolean {
  return (
    seat.role === 'mafia' ||
    seat.role === 'cleaner' ||
    seat.role === 'daredevil' ||
    (seat.role === 'reviver' && seat.alliedWithMafia)
  );
}

export function isFireClan(role: RoleId): boolean {
  return role === 'burner' || role === 'fire_goose' || role === 'soaker';
}

export function isSyndicateKiller(role: RoleId): boolean {
  return role === 'mafia' || role === 'daredevil';
}

export function isCleanerActingAsLastMafia(
  seat: Pick<Seat, 'role' | 'alive'>,
  seats: Seat[],
): boolean {
  if (seat.role !== 'cleaner' || !seat.alive) return false;
  return !seats.some((s) => s.alive && (s.role === 'mafia' || s.role === 'daredevil'));
}

export function isNightRoleSuspect(seat: Pick<Seat, 'role'>): boolean {
  return (
    seat.role === 'mafia' ||
    seat.role === 'cleaner' ||
    seat.role === 'daredevil' ||
    seat.role === 'burner' ||
    seat.role === 'fire_goose' ||
    seat.role === 'soaker' ||
    seat.role === 'murder'
  );
}

export function knowsPartner(
  a: Pick<Seat, 'id' | 'role' | 'alliedWithMafia'>,
  b: Pick<Seat, 'id' | 'role' | 'alliedWithMafia'>,
): boolean {
  if (a.id === b.id) return false;
  if (a.role === 'gambler' || b.role === 'gambler') return false;
  if (a.role === b.role) return true;
  if (isSyndicate(a) && isSyndicate(b)) return true;
  if (isFireClan(a.role) && isFireClan(b.role)) return true;
  return false;
}

export function createDefaultNightAction(
  seat?: Pick<Seat, 'role' | 'storedGas'>,
  seats?: Seat[],
): NightAction {
  const anyDoused = seats ? seats.some((s) => s.alive && s.doused) : false;
  const anyNonDoused = seats ? seats.some((s) => s.alive && !s.doused) : true;
  let soakerMove: 'wipe' | 'spray' = 'wipe';
  if (seat && seat.role === 'soaker') {
    soakerMove = anyDoused ? 'wipe' : seat.storedGas > 0 ? 'spray' : 'wipe';
  }
  const burnerMove: 'spray' | 'ignite' = !anyNonDoused && anyDoused ? 'ignite' : 'spray';
  return {
    targetId: null,
    secondaryTargetId: null,
    burnerMove,
    soakerMove,
    skip: false,
  };
}

export function createMatch(config: GameConfig): GameState {
  const pool: RoleId[] = [];
  for (const role of ROLE_ORDER) {
    const count = config.roleCounts[role] || 0;
    for (let i = 0; i < count; i++) pool.push(role);
  }
  while (pool.length < config.playerCount) pool.push('city_guy');
  pool.length = config.playerCount;

  let humanRole: RoleId;
  if (config.playerRole !== 'RANDOM') {
    const idx = pool.indexOf(config.playerRole);
    if (idx !== -1) {
      pool.splice(idx, 1);
      humanRole = config.playerRole;
    } else {
      pool.shift();
      humanRole = config.playerRole;
    }
  } else {
    const shuffled = shuffle(pool);
    humanRole = shuffled.shift() ?? 'city_guy';
    pool.splice(0, pool.length, ...shuffled);
  }

  const botRoles = shuffle(pool);
  const botNames = shuffle(BOT_NAMES).slice(0, config.playerCount - 1);
  const seats: Seat[] = [];

  seats.push({
    id: 0,
    name: 'You (Detective)',
    isHuman: true,
    role: humanRole,
    difficulty: 'normal',
    alive: true,
    deathCause: null,
    savedTonight: false,
    revivedTonight: false,
    doused: false,
    dousedDaysLeft: 0,
    storedGas: 0,
    coins: 0,
    alliedWithMafia: false,
    deathHiddenForDay: false,
    deathRevealed: false,
    protectedTonight: false,
    roleblockedTonight: false,
    suspicion: {},
    copHistory: [],
    lastClaimedRole: null,
    hasSpokenToday: false,
    votedFor: null,
  });

  for (let i = 0; i < config.playerCount - 1; i++) {
    const botRole: RoleId = botRoles[i] || 'city_guy';
    const diff: Difficulty =
      config.roleDifficulty?.[botRole] || config.perBotDifficulty[i] || config.globalDifficulty;
    seats.push({
      id: i + 1,
      name: botNames[i] || `Agent ${i + 2}`,
      isHuman: false,
      role: botRole,
      difficulty: diff,
      alive: true,
      deathCause: null,
      savedTonight: false,
      revivedTonight: false,
      doused: false,
      dousedDaysLeft: 0,
      storedGas: 0,
      coins: 0,
      alliedWithMafia: false,
      deathHiddenForDay: false,
      deathRevealed: false,
      protectedTonight: false,
      roleblockedTonight: false,
      suspicion: {},
      copHistory: [],
      lastClaimedRole: null,
      hasSpokenToday: false,
      votedFor: null,
    });
  }

  for (const a of seats) {
    for (const b of seats) {
      if (b.id === a.id) continue;
      const friendly = knowsPartner(a, b);
      a.suspicion[b.id] = friendly ? 0 : 10 + Math.floor(Math.random() * 10);
    }
  }

  const humanRoleDef = ROLES[humanRole];
  const logs: LogEntry[] = [
    {
      id: makeId(),
      round: 1,
      phase: 'NIGHT',
      kind: 'system',
      text: `Case opened with ${config.playerCount} seats around the table. Your dossier reads: ${humanRoleDef.name} (${humanRoleDef.factionLabel}).`,
    },
  ];

  const humanSeat = seats[0];
  const partnerNames = seats
    .filter((s) => !s.isHuman && knowsPartner(humanSeat, s))
    .map((s) => `${s.name} (${ROLES[s.role].name})`);

  if (isSyndicate(humanSeat)) {
    logs.push({
      id: makeId(),
      round: 1,
      phase: 'NIGHT',
      kind: 'private',
      text:
        partnerNames.length > 0
          ? `Syndicate Whisper: Your Syndicate partners are ${partnerNames.join(', ')}.`
          : 'Syndicate Whisper: You are the lone Syndicate operative at this table.',
    });
  } else if (isFireClan(humanSeat.role)) {
    logs.push({
      id: makeId(),
      round: 1,
      phase: 'NIGHT',
      kind: 'private',
      text:
        partnerNames.length > 0
          ? `Fire Clan Pact: Your Fire Clan partners are ${partnerNames.join(', ')}.`
          : 'Fire Clan Pact: You are the lone Fire Clan operative at this table.',
    });
  } else if (partnerNames.length > 0) {
    logs.push({
      id: makeId(),
      round: 1,
      phase: 'NIGHT',
      kind: 'private',
      text: `Same-Role Intel: You recognize your fellow ${humanRoleDef.name} partner(s): ${partnerNames.join(', ')}.`,
    });
  }

  const botNightActions = computeBotNightActions(seats, 1);

  return {
    phase: 'NIGHT',
    round: 1,
    seats,
    humanSeatId: 0,
    config,
    logs,
    dawnHeadline: 'Midnight Falls',
    dawnSubtext: 'Make your move under the cover of darkness.',
    nightSelection: createDefaultNightAction(humanSeat, seats),
    botNightActions,
    nightWhispers: initialNightWhispers(seats, 0, botNightActions, 1),
    daySpeechCount: 0,
    maxDaySpeeches: Math.min(3, Math.max(2, Math.floor((config.playerCount - 1) / 3))),
    playerSpokeToday: false,
    currentAccusedId: null,
    lastLynchedSeatId: null,
    winner: null,
    winReason: '',
  };
}

export function hasMandatoryMoveForRole(
  role: RoleId,
  seats: Seat[],
  actor: Seat,
  blind = false,
): boolean {
  if (role === 'city_guy' || role === 'jester') return false;
  if (role === 'doc') return seats.some((s) => s.alive);
  if (
    role === 'cop' ||
    role === 'siren' ||
    role === 'hacker' ||
    role === 'mafia' ||
    role === 'daredevil' ||
    role === 'murder'
  ) {
    if (blind) return seats.some((s) => s.alive && s.id !== actor.id);
    if (role === 'mafia' || role === 'daredevil') {
      return seats.some((s) => s.alive && s.id !== actor.id && !isSyndicate(s));
    }
    return seats.some((s) => s.alive && s.id !== actor.id);
  }
  if (role === 'cleaner') {
    // Cleaner acts after strikes; at night start, either dead unrevealed bodies exist or strikes might create them.
    // Let human Cleaner / Gambler-Cleaner always proceed into the night strike window, then check if bodies exist.
    return seats.some((s) => !s.alive && !s.deathRevealed) || seats.some((s) => s.alive && s.id !== actor.id);
  }
  if (role === 'reviver') {
    if (actor.coins < 3) return false;
    return seats.some((s) => !s.alive && (s.deathRevealed || (!blind && isSyndicate(actor))));
  }
  if (role === 'burner') {
    const anyDoused = seats.some((s) => s.alive && s.doused);
    const anySprayTarget = seats.some(
      (s) => s.alive && s.id !== actor.id && !s.doused && (blind || !isFireClan(s.role)),
    );
    return anyDoused || anySprayTarget;
  }
  if (role === 'fire_goose') {
    return seats.some((s) => s.alive && !s.doused);
  }
  if (role === 'soaker') {
    const canWipe = seats.some((s) => s.alive && s.doused);
    const canSpray = actor.storedGas > 0 && seats.some((s) => s.alive && !s.doused);
    const fireClanMaySpray = seats.some(
      (s) => s.alive && s.id !== actor.id && (s.role === 'burner' || s.role === 'fire_goose'),
    );
    return canWipe || canSpray || fireClanMaySpray;
  }
  return false;
}

export function triggerHumanGamblerRoll(state: GameState): GameState {
  if (state.phase !== 'NIGHT' || state.gamblerNightState) return state;
  const human = state.seats[state.humanSeatId];
  if (!human || !human.alive || human.role !== 'gambler') return state;

  const candidates = ROLE_ORDER.filter((r) => r !== 'gambler');
  const rolledRole = candidates[Math.floor(Math.random() * candidates.length)];
  const hasValidMove = hasMandatoryMoveForRole(rolledRole, state.seats, human, true);
  const anyDoused = state.seats.some((s) => s.alive && s.doused);
  const anyNonDoused = state.seats.some((s) => s.alive && !s.doused);

  const burnerMove: 'spray' | 'ignite' = !anyNonDoused && anyDoused ? 'ignite' : 'spray';
  const soakerMove: 'wipe' | 'spray' = anyDoused ? 'wipe' : 'spray';

  let reason: string | undefined;
  if (!hasValidMove) {
    if (rolledRole === 'city_guy' || rolledRole === 'jester') {
      reason = `${ROLES[rolledRole].name} has no night ability.`;
    } else if (rolledRole === 'reviver') {
      reason = `Need 3 coins to revive a dead seat (you have ${human.coins}/3).`;
    } else if (rolledRole === 'fire_goose') {
      reason = 'Every living player is already sprayed with gasoline.';
    } else if (rolledRole === 'soaker') {
      reason = 'Nobody is sprayed with gasoline and you have 0 stored gas.';
    } else {
      reason = 'No valid targets are available tonight.';
    }
  }

  const note = hasValidMove
    ? `Gambler Roll: You drew ${ROLES[rolledRole].name} for tonight! Because it is technically possible, you must use this ability (blind to everyone's real roles).`
    : `Gambler Roll: You drew ${ROLES[rolledRole].name}, but no move is technically possible tonight (${reason}).`;

  return {
    ...state,
    gamblerNightState: {
      rolledRole,
      hasValidMove,
      reason,
    },
    nightSelection: {
      targetId: null,
      secondaryTargetId: null,
      burnerMove,
      soakerMove,
      skip: !hasValidMove,
      gamblerRolledRole: rolledRole,
    },
    logs: [
      ...state.logs,
      {
        id: makeId(),
        round: state.round,
        phase: 'NIGHT',
        kind: 'private',
        text: note,
      },
    ],
  };
}

function partnerTakenTargets(
  actor: Seat,
  seats: Seat[],
  existingActions?: Record<number, NightAction>,
): Set<number> {
  const taken = new Set<number>();
  if (!existingActions) return taken;
  for (const [idStr, act] of Object.entries(existingActions)) {
    const id = Number(idStr);
    if (id === actor.id) continue;
    const partner = seats.find((s) => s.id === id && s.alive);
    if (!partner || !knowsPartner(actor, partner) || act.skip) continue;
    if (act.targetId !== null) taken.add(act.targetId);
    if (act.secondaryTargetId !== null) taken.add(act.secondaryTargetId);
  }
  return taken;
}

export function decideBotAction(
  bot: Seat,
  seats: Seat[],
  round: number,
  existingActions?: Record<number, NightAction>,
  avoidIds?: Set<number>,
  overrideRole?: RoleId,
  blind = false,
): NightAction {
  const effectiveRole = overrideRole ?? bot.role;
  const isBlind = blind || bot.role === 'gambler';
  const livingOthers = seats.filter((s) => s.alive && s.id !== bot.id);

  const emptyAction = (skip: boolean, extra?: Partial<NightAction>): NightAction => ({
    targetId: null,
    secondaryTargetId: null,
    burnerMove: 'spray',
    soakerMove: 'wipe',
    skip,
    ...extra,
  });

  if (bot.role === 'gambler' && !overrideRole) {
    const gambleChance = bot.difficulty === 'hard' ? 0.78 : bot.difficulty === 'normal' ? 0.75 : 0.7;
    if (Math.random() > gambleChance) {
      return emptyAction(true, { gamblerRolledRole: null });
    }
    const candidates = ROLE_ORDER.filter((r) => r !== 'gambler');
    const rolledRole = candidates[Math.floor(Math.random() * candidates.length)];
    const act = decideBotAction(bot, seats, round, undefined, undefined, rolledRole, true);
    const possible = hasMandatoryMoveForRole(rolledRole, seats, bot, true);
    return {
      ...act,
      skip: !possible,
      gamblerRolledRole: rolledRole,
    };
  }

  if (livingOthers.length === 0 && effectiveRole !== 'doc' && effectiveRole !== 'reviver' && effectiveRole !== 'fire_goose' && effectiveRole !== 'soaker') {
    return emptyAction(true);
  }

  if (effectiveRole === 'city_guy' || effectiveRole === 'jester') {
    return emptyAction(true);
  }

  const taken = isBlind ? new Set<number>() : partnerTakenTargets(bot, seats, existingActions);
  if (avoidIds) avoidIds.forEach((id) => taken.add(id));

  if (effectiveRole === 'mafia') {
    const targets = isBlind ? livingOthers : livingOthers.filter((s) => !isSyndicate(s));
    if (targets.length === 0) return emptyAction(true);
    if (!isBlind && existingActions && !avoidIds) {
      for (const [idStr, act] of Object.entries(existingActions)) {
        const mate = seats.find((s) => s.id === Number(idStr) && s.alive);
        if (mate && mate.role === 'mafia' && !act.skip && act.targetId !== null) {
          return emptyAction(false, { targetId: act.targetId });
        }
      }
    }
    const preferred = targets.filter((s) => !avoidIds?.has(s.id));
    const pool = preferred.length > 0 ? preferred : targets;
    if (bot.difficulty === 'easy' || isBlind) {
      return emptyAction(false, { targetId: pool[Math.floor(Math.random() * pool.length)].id });
    }
    const highValue = pool.filter((s) => s.lastClaimedRole === 'cop' || s.lastClaimedRole === 'doc');
    if (highValue.length > 0 && (bot.difficulty === 'hard' || Math.random() < 0.7)) {
      return emptyAction(false, { targetId: highValue[Math.floor(Math.random() * highValue.length)].id });
    }
    return emptyAction(false, { targetId: pool[Math.floor(Math.random() * pool.length)].id });
  }

  if (effectiveRole === 'daredevil') {
    const targets = isBlind ? livingOthers : livingOthers.filter((s) => !isSyndicate(s));
    if (targets.length === 0) return emptyAction(true);
    if (!isBlind && Math.random() < 0.14) {
      return emptyAction(true);
    }
    const unchosen = targets.filter((s) => !taken.has(s.id));
    const pool = unchosen.length > 0 ? unchosen : targets;
    if (!isBlind && bot.difficulty !== 'easy') {
      const priority = pool.filter(
        (s) => s.lastClaimedRole === 'cop' || s.lastClaimedRole === 'doc' || s.lastClaimedRole === 'siren',
      );
      if (priority.length > 0 && Math.random() < 0.7) {
        return emptyAction(false, { targetId: priority[Math.floor(Math.random() * priority.length)].id });
      }
    }
    return emptyAction(false, { targetId: pool[Math.floor(Math.random() * pool.length)].id });
  }

  if (effectiveRole === 'cleaner') {
    // When Cleaner is the last Syndicate operative alive, Cleaner takes over the Mafia Syndicate Hit
    if (!isBlind && isCleanerActingAsLastMafia(bot, seats)) {
      const hitPool = livingOthers.filter((s) => !isSyndicate(s));
      const targets = hitPool.length > 0 ? hitPool : livingOthers;
      if (targets.length === 0) return emptyAction(true);
      if (bot.difficulty !== 'easy') {
        const highValue = targets.filter((s) => s.lastClaimedRole === 'cop' || s.lastClaimedRole === 'doc');
        if (highValue.length > 0 && (bot.difficulty === 'hard' || Math.random() < 0.7)) {
          return emptyAction(false, { targetId: highValue[Math.floor(Math.random() * highValue.length)].id });
        }
      }
      return emptyAction(false, { targetId: targets[Math.floor(Math.random() * targets.length)].id });
    }
    const deadUnrevealed = seats.filter((s) => !s.alive && !s.deathRevealed);
    if (deadUnrevealed.length > 0 && (isBlind || Math.random() < 0.65)) {
      return emptyAction(false, {
        targetId: deadUnrevealed[Math.floor(Math.random() * deadUnrevealed.length)].id,
      });
    }
    if (!isBlind && existingActions) {
      for (const [idStr, act] of Object.entries(existingActions)) {
        const mate = seats.find((s) => s.id === Number(idStr) && s.alive);
        if (mate && (mate.role === 'mafia' || mate.role === 'daredevil') && !act.skip && act.targetId !== null) {
          return emptyAction(false, { targetId: act.targetId });
        }
      }
    }
    const pool = isBlind ? livingOthers : livingOthers.filter((s) => !isSyndicate(s));
    const finalPool = pool.length > 0 ? pool : livingOthers;
    if (finalPool.length === 0) return emptyAction(true);
    return emptyAction(false, { targetId: finalPool[Math.floor(Math.random() * finalPool.length)].id });
  }

  if (effectiveRole === 'reviver') {
    if (bot.coins >= 3) {
      const deadPool = seats.filter((s) => !s.alive && (s.deathRevealed || (!isBlind && bot.alliedWithMafia)));
      if (deadPool.length > 0) {
        const syndicateDead = !isBlind && bot.alliedWithMafia
          ? deadPool.filter((s) => s.role === 'mafia' || s.role === 'cleaner' || s.role === 'daredevil')
          : [];
        const pool = syndicateDead.length > 0 ? syndicateDead : deadPool;
        return emptyAction(false, { targetId: pool[Math.floor(Math.random() * pool.length)].id });
      }
    }
    return emptyAction(true);
  }

  if (effectiveRole === 'cop') {
    const base = isBlind ? livingOthers : livingOthers.filter((s) => s.role !== 'cop');
    const unchecked = base.filter((s) => !bot.copHistory.some((h) => h.targetId === s.id));
    const pool = unchecked.length > 0 ? unchecked : base.length > 0 ? base : livingOthers;
    const unchosen = pool.filter((s) => !taken.has(s.id));
    const finalPool = unchosen.length > 0 ? unchosen : pool;
    if (finalPool.length === 0) return emptyAction(true);
    if (!isBlind && bot.difficulty === 'hard') {
      const sorted = [...finalPool].sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
      return emptyAction(false, { targetId: sorted[0].id });
    }
    return emptyAction(false, { targetId: finalPool[Math.floor(Math.random() * finalPool.length)].id });
  }

  if (effectiveRole === 'doc') {
    const livingAll = seats.filter((s) => s.alive);
    const unchosen = livingAll.filter((s) => !taken.has(s.id));
    const pool = unchosen.length > 0 ? unchosen : livingAll;
    if (pool.length === 0) return emptyAction(true);
    if (bot.difficulty === 'easy' || isBlind) {
      return emptyAction(false, { targetId: pool[Math.floor(Math.random() * pool.length)].id });
    }
    const claims = pool.filter(
      (s) => s.id !== bot.id && (s.lastClaimedRole === 'cop' || s.lastClaimedRole === 'siren'),
    );
    if (claims.length > 0 && Math.random() < 0.75) {
      return emptyAction(false, { targetId: claims[0].id });
    }
    if ((round === 1 || Math.random() < 0.3) && !taken.has(bot.id)) {
      return emptyAction(false, { targetId: bot.id });
    }
    const sorted = [...pool].sort((a, b) => (bot.suspicion[a.id] || 0) - (bot.suspicion[b.id] || 0));
    return emptyAction(false, { targetId: sorted[0].id });
  }

  if (effectiveRole === 'siren') {
    const base = isBlind ? livingOthers : livingOthers.filter((s) => s.role !== 'siren');
    const pool = base.length > 0 ? base : livingOthers;
    const unchosen = pool.filter((s) => !taken.has(s.id));
    const finalPool = unchosen.length > 0 ? unchosen : pool;
    if (finalPool.length === 0) return emptyAction(true);
    if (bot.difficulty === 'easy' || isBlind) {
      return emptyAction(false, { targetId: finalPool[Math.floor(Math.random() * finalPool.length)].id });
    }
    const sorted = [...finalPool].sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
    return emptyAction(false, { targetId: sorted[0].id });
  }

  if (effectiveRole === 'hacker') {
    const base = isBlind ? livingOthers : livingOthers.filter((s) => s.role !== 'hacker');
    const pool = base.length > 0 ? base : livingOthers;
    const unchosen = pool.filter((s) => !taken.has(s.id));
    const finalPool = unchosen.length >= 2 ? unchosen : pool;
    const ordered =
      bot.difficulty === 'easy' || isBlind
        ? shuffle(finalPool)
        : [...finalPool].sort((a, b) => (bot.suspicion[b.id] || 0) - (bot.suspicion[a.id] || 0));
    return emptyAction(ordered.length === 0, {
      targetId: ordered[0]?.id ?? null,
      secondaryTargetId: ordered[1]?.id ?? null,
    });
  }

  if (effectiveRole === 'burner') {
    const rivals = isBlind ? livingOthers : livingOthers.filter((s) => !isFireClan(s.role));
    const pool = rivals.length > 0 ? rivals : livingOthers;
    const sprayedRivals = pool.filter((s) => s.doused);
    const allSprayed = seats.filter((s) => s.alive && s.doused);
    const fireClanSprayedCount = isBlind ? 0 : seats.filter((s) => s.alive && isFireClan(s.role) && s.doused).length;
    const unsprayed = pool.filter((s) => !s.doused);
    const unchosen = unsprayed.filter((s) => !taken.has(s.id));

    const partnerIgniting =
      !isBlind &&
      existingActions &&
      Object.entries(existingActions).some(([idStr, act]) => {
        const mate = seats.find((s) => s.id === Number(idStr) && s.alive);
        return mate && mate.id !== bot.id && mate.role === 'burner' && !act.skip && act.burnerMove === 'ignite';
      });
    const humanBurnerAlive = !isBlind && seats.some((s) => s.isHuman && s.alive && isFireClan(s.role));
    const shouldHoldForSoaker = !isBlind && fireClanSprayedCount > 0 && seats.some((s) => s.alive && s.role === 'soaker');

    const canIgnite = isBlind ? allSprayed.length > 0 : sprayedRivals.length > 0;
    const wantsIgnite =
      canIgnite &&
      !partnerIgniting &&
      !shouldHoldForSoaker &&
      (unsprayed.length === 0 ||
        (sprayedRivals.length >= 1 && pool.length <= 2) ||
        (!humanBurnerAlive &&
          (isBlind
            ? allSprayed.length >= 2 && Math.random() < 0.65
            : bot.difficulty === 'hard'
              ? sprayedRivals.length >= 3 && Math.random() < 0.7
              : sprayedRivals.length >= 3 && Math.random() < 0.55)));

    if (wantsIgnite) {
      return emptyAction(false, { burnerMove: 'ignite' });
    }
    const targetPool = unchosen.length > 0 ? unchosen : unsprayed.length > 0 ? unsprayed : pool;
    if (targetPool.length === 0) {
      return allSprayed.length > 0 ? emptyAction(false, { burnerMove: 'ignite' }) : emptyAction(true);
    }
    return emptyAction(false, {
      targetId: targetPool[Math.floor(Math.random() * targetPool.length)].id,
      burnerMove: 'spray',
    });
  }

  if (effectiveRole === 'fire_goose') {
    const aliveNonDoused = seats.filter((s) => s.alive && !s.doused);
    if (aliveNonDoused.length === 0) return emptyAction(true);
    if (isBlind) return emptyAction(false);
    // Fire Goose can gamble or skip; gambles frequently (~80%, or ~85% if Soaker is alive to bail out Clan)
    const soakerAlive = seats.some((s) => s.alive && s.role === 'soaker');
    const gambleChance = soakerAlive ? 0.85 : bot.difficulty === 'hard' ? 0.7 : 0.8;
    return emptyAction(Math.random() > gambleChance);
  }

  if (effectiveRole === 'soaker') {
    const allSprayed = seats.filter((s) => s.alive && s.doused);
    const allUnsprayed = seats.filter((s) => s.alive && !s.doused);

    if (!isBlind) {
      const fireClanSprayed = allSprayed.filter((s) => isFireClan(s.role));
      if (fireClanSprayed.length > 0) {
        const selfFirst = fireClanSprayed.find((s) => s.id === bot.id) ?? fireClanSprayed[0];
        return emptyAction(false, { targetId: selfFirst.id, soakerMove: 'wipe' });
      }
      const enemyUnsprayed = livingOthers.filter((s) => !isFireClan(s.role) && !s.doused);
      const unchosenEnemy = enemyUnsprayed.filter((s) => !taken.has(s.id));
      if (bot.storedGas > 0 && enemyUnsprayed.length > 0) {
        const sprayPool = unchosenEnemy.length > 0 ? unchosenEnemy : enemyUnsprayed;
        return emptyAction(false, {
          targetId: sprayPool[Math.floor(Math.random() * sprayPool.length)].id,
          soakerMove: 'spray',
        });
      }
      if (allSprayed.length > 0 && bot.storedGas === 0) {
        const target = allSprayed.find((s) => !isFireClan(s.role)) ?? allSprayed[0];
        return emptyAction(false, { targetId: target.id, soakerMove: 'wipe' });
      }
      return emptyAction(true);
    }

    // Blind Gambler rolling Soaker: must act if technically possible
    if (allSprayed.length > 0) {
      const target = allSprayed.find((s) => s.id === bot.id) ?? allSprayed[Math.floor(Math.random() * allSprayed.length)];
      return emptyAction(false, { targetId: target.id, soakerMove: 'wipe' });
    }
    if (bot.storedGas > 0 && allUnsprayed.length > 0) {
      const nonSelfUnsprayed = allUnsprayed.filter((s) => s.id !== bot.id);
      const pool = nonSelfUnsprayed.length > 0 ? nonSelfUnsprayed : allUnsprayed;
      return emptyAction(false, {
        targetId: pool[Math.floor(Math.random() * pool.length)].id,
        soakerMove: 'spray',
      });
    }
    return emptyAction(true);
  }

  if (effectiveRole === 'murder') {
    const base = isBlind ? livingOthers : livingOthers.filter((s) => s.role !== 'murder');
    const pool = base.length > 0 ? base : livingOthers;
    const unchosen = pool.filter((s) => !taken.has(s.id));
    const finalPool = unchosen.length > 0 ? unchosen : pool;
    if (finalPool.length === 0) return emptyAction(true);
    if (!isBlind && bot.difficulty === 'hard') {
      const prio = finalPool.filter((s) => s.lastClaimedRole === 'cop' || s.role === 'mafia' || s.role === 'burner');
      if (prio.length > 0 && Math.random() < 0.6) {
        return emptyAction(false, { targetId: prio[0].id });
      }
    }
    return emptyAction(false, { targetId: finalPool[Math.floor(Math.random() * finalPool.length)].id });
  }

  return emptyAction(true);
}

export function computeBotNightActions(seats: Seat[], round: number): Record<number, NightAction> {
  const actions: Record<number, NightAction> = {};
  const priorityRank = (r: RoleId): number => {
    if (r === 'mafia') return 0;
    if (r === 'daredevil') return 1;
    if (r === 'burner' || r === 'fire_goose') return 2;
    if (r === 'soaker') return 3;
    if (r === 'cleaner') return 4;
    return 5;
  };
  const ordered = [...seats].sort((a, b) => {
    const diff = priorityRank(a.role) - priorityRank(b.role);
    return diff !== 0 ? diff : a.id - b.id;
  });
  for (const seat of ordered) {
    if (!seat.alive || seat.isHuman) continue;
    actions[seat.id] = decideBotAction(seat, seats, round, actions);
  }
  return actions;
}

export function describeNightAction(
  action: NightAction | undefined,
  seats: Seat[],
  role: RoleId,
): string {
  if (!action || action.skip) return 'Hold / Wait tonight';
  const effectiveRole = action.gamblerRolledRole ?? role;
  if (!ROLES[effectiveRole].nightActionLabel) return 'Resting until dawn';
  if (effectiveRole === 'burner') {
    return action.burnerMove === 'ignite'
      ? `Ignite (${seats.filter((s) => s.alive && s.doused).length} sprayed)`
      : `Spray Gas → ${seats.find((s) => s.id === action.targetId)?.name ?? 'someone'}`;
  }
  if (effectiveRole === 'fire_goose') {
    return 'Gamble Spray (Random alive player)';
  }
  if (effectiveRole === 'soaker') {
    const targetName = seats.find((s) => s.id === action.targetId)?.name ?? 'someone';
    return action.soakerMove === 'spray'
      ? `Spray Stored Gas → ${targetName}`
      : `Wipe Gas → ${targetName}`;
  }
  if (effectiveRole === 'hacker') {
    const targets = [action.targetId, action.secondaryTargetId]
      .filter((id): id is number => id !== null)
      .map((id) => seats.find((s) => s.id === id)?.name ?? 'someone');
    return targets.length > 0 ? `Hack → ${targets.join(' & ')}` : 'Hold / Wait tonight';
  }
  const targetSeat = seats.find((s) => s.id === action.targetId);
  const targetName = targetSeat?.name ?? 'someone';
  if (effectiveRole === 'mafia') return `Syndicate Hit → ${targetName}`;
  if (effectiveRole === 'daredevil') return `Russian Roulette → ${targetName}`;
  if (effectiveRole === 'cleaner') {
    if (
      !action.gamblerRolledRole &&
      !seats.some((s) => s.alive && (s.role === 'mafia' || s.role === 'daredevil'))
    ) {
      return `Last Mafia Hit → ${targetName}`;
    }
    return `Hide Body → ${targetName}`;
  }
  if (effectiveRole === 'reviver') {
    return action.targetId !== null ? `Revive → ${targetName}` : 'Collecting coins';
  }
  if (effectiveRole === 'cop') return `Investigate → ${targetName}`;
  if (effectiveRole === 'doc') return `Protect → ${targetName}`;
  if (effectiveRole === 'siren') return `Distract → ${targetName}`;
  if (effectiveRole === 'murder') return `Strike → ${targetName}`;
  return `Target → ${targetName}`;
}

export function buildMafiaAlliance(state: GameState): GameState {
  if (state.phase !== 'NIGHT') return state;
  const seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion } }));
  const human = seats[state.humanSeatId];
  if (!human || !human.alive) return state;

  const hasSyndicate = seats.some(
    (s) => s.alive && (s.role === 'mafia' || s.role === 'cleaner' || s.role === 'daredevil'),
  );
  const unalliedRevivers = seats.filter((s) => s.alive && s.role === 'reviver' && !s.alliedWithMafia);
  const canSeal =
    hasSyndicate &&
    unalliedRevivers.length > 0 &&
    ((human.role === 'reviver' && !human.alliedWithMafia) ||
      human.role === 'mafia' ||
      human.role === 'cleaner' ||
      human.role === 'daredevil');

  if (!canSeal) return state;

  for (const rev of unalliedRevivers) rev.alliedWithMafia = true;
  for (const a of seats) {
    for (const b of seats) {
      if (a.id !== b.id && isSyndicate(a) && isSyndicate(b)) {
        a.suspicion[b.id] = 0;
      }
    }
  }

  const syndicateNames = seats
    .filter((s) => !s.isHuman && isSyndicate(s))
    .map((s) => `${s.name} (${ROLES[s.role].name})`);

  const logs: LogEntry[] = [
    ...state.logs,
    {
      id: makeId(),
      round: state.round,
      phase: 'NIGHT',
      kind: 'private',
      text: `Secret Alliance Forged: The Reviver and Mafia Syndicate now share intel and win together! Partners: ${syndicateNames.join(', ')}.`,
    },
  ];

  const partnerRep = unalliedRevivers[0].isHuman
    ? seats.find((s) => s.alive && (s.role === 'mafia' || s.role === 'cleaner' || s.role === 'daredevil'))
    : unalliedRevivers[0];

  const nightWhispers: NightWhisper[] = [
    ...state.nightWhispers,
    {
      id: makeId(),
      speakerId: human.id,
      speakerName: 'You',
      text: 'Sealed the secret alliance—we are working together from here on.',
    },
    {
      id: makeId(),
      speakerId: partnerRep?.id ?? 0,
      speakerName: partnerRep?.name ?? 'Syndicate',
      text: 'Deal struck. You can see all Syndicate members now—let us win this together.',
    },
  ];

  return { ...state, seats, logs, nightWhispers };
}

export function initialNightWhispers(
  seats: Seat[],
  humanId: number,
  botActions: Record<number, NightAction>,
  round: number,
): NightWhisper[] {
  const human = seats[humanId];
  if (!human || !human.alive || human.role === 'gambler') return [];
  const partners = seats.filter((s) => s.alive && !s.isHuman && knowsPartner(human, s));
  if (partners.length === 0) return [];

  const whispers: NightWhisper[] = [];
  for (const partner of partners.slice(0, 3)) {
    const act = botActions[partner.id];
    const targetName = seats.find((s) => s.id === act?.targetId)?.name ?? 'someone';
    let text = '';
    if (!ROLES[partner.role].nightActionLabel) {
      text =
        round === 1
          ? `Quiet heads-up—we share the ${ROLES[partner.role].name} card. Should we push someone tomorrow or stay low?`
          : 'Still standing together. Let us figure out whether to speak up at sunrise or lay low.';
    } else if (partner.role === 'burner') {
      const sprayedCount = seats.filter((s) => s.alive && s.doused).length;
      const fireClanSprayed = seats.filter((s) => s.alive && isFireClan(s.role) && s.doused).length;
      text =
        act?.burnerMove === 'ignite'
          ? `I have the match ready—${sprayedCount} seat(s) are soaked. Should I ignite tonight or wait for more gas?`
          : fireClanSprayed > 0
            ? `Caution: ${fireClanSprayed} of our Fire Clan is soaked! I am lining up to spray ${targetName} while Soaker wipes.`
            : `I am lining up to spray ${targetName} tonight. Let us coordinate sprays or tell me when to ignite.`;
    } else if (partner.role === 'fire_goose') {
      text =
        act && !act.skip
          ? 'Feeling lucky tonight—I am ready to gamble a random gas spray (could hit anyone!). Tell me to hold or go ahead.'
          : 'Holding my reckless gamble tonight unless you want me to spin the nozzle.';
    } else if (partner.role === 'soaker') {
      text =
        act && !act.skip
          ? `${describeNightAction(act, seats, partner.role)} (${partner.storedGas} gas stored). Ready to keep the Fire Clan dry.`
          : `Standing by with the solvent (${partner.storedGas} gas stored)—say the word if anyone needs wiping or spraying.`;
    } else if (partner.role === 'hacker') {
      text = `${describeNightAction(act, seats, partner.role)}. Should I run the hack tonight or hold off?`;
    } else if (partner.role === 'mafia') {
      text = `I have my sights on ${targetName} for tonight's hit. Should we strike now or switch targets?`;
    } else if (partner.role === 'daredevil') {
      text =
        act && !act.skip
          ? `Revolver has one live chamber—I am eyeing ${targetName} for Russian roulette. Tell me to shoot or hold.`
          : 'Spinning the cylinder quietly tonight—say the word if you want me to dare someone.';
    } else if (partner.role === 'cleaner') {
      text = isCleanerActingAsLastMafia(partner, seats)
        ? `Last Mafia standing—I have my sights on ${targetName} for tonight's Syndicate hit.`
        : act && !act.skip && act.targetId !== null
          ? `Clean-up is last Mafia—once strikes and fires finish, I am eyeing ${targetName} to hide for 1 day.`
          : 'Cleaner acts last—once all strikes & fires settle, I can hide 1 body for a day.';
    } else if (partner.role === 'reviver') {
      text =
        partner.coins >= 3 && act && !act.skip && act.targetId !== null
          ? `Allied and ready—I have ${partner.coins} coins to revive ${targetName}. Should I bring them back tonight?`
          : `Allied with the Syndicate (${partner.coins}/3 coins saved for a revival).`;
    } else {
      text = `My plan tonight: ${describeNightAction(act, seats, partner.role)}. Should we go through with this or hold off?`;
    }
    whispers.push({
      id: makeId(),
      speakerId: partner.id,
      speakerName: partner.name,
      text,
    });
  }
  return whispers;
}

export function sendNightWhisper(
  state: GameState,
  command: NightWhisperCommand,
  suggestedTargetId?: number | null,
): GameState {
  if (state.phase !== 'NIGHT') return state;
  const human = state.seats[state.humanSeatId];
  if (!human || !human.alive || human.role === 'gambler') return state;

  const partners = state.seats.filter((s) => s.alive && !s.isHuman && knowsPartner(human, s));
  if (partners.length === 0) return state;

  const nextActions = { ...state.botNightActions };
  const whispers = [...state.nightWhispers];
  const suggestedSeat =
    suggestedTargetId != null
      ? state.seats.find((s) => s.id === suggestedTargetId && (s.alive || !s.deathRevealed))
      : undefined;

  let humanText = '';
  if (command === 'ask_should_act') {
    humanText = 'Should we actually make a move tonight, or hold off?';
  } else if (command === 'tell_go') {
    humanText = 'Go ahead—lock in your move for tonight.';
  } else if (command === 'tell_hold') {
    humanText = 'Hold back tonight—skip your move and stay low.';
  } else if (command === 'suggest_target' && suggestedSeat) {
    humanText = `Switch targets to ${suggestedSeat.name} tonight.`;
  } else if (command === 'split_targets') {
    humanText = 'Split our targets so we cover different seats tonight.';
  } else if (command === 'burner_ignite') {
    humanText = 'Light the match tonight—ignite everyone soaked in gasoline!';
  } else if (command === 'burner_spray_only') {
    humanText = 'Save the match—just spray another player tonight.';
  }

  if (!humanText) return state;

  whispers.push({
    id: makeId(),
    speakerId: human.id,
    speakerName: 'You',
    text: humanText,
  });

  const avoidIds = new Set<number>();
  if (state.nightSelection.targetId !== null) avoidIds.add(state.nightSelection.targetId);
  if (state.nightSelection.secondaryTargetId !== null) {
    avoidIds.add(state.nightSelection.secondaryTargetId);
  }

  for (const partner of partners) {
    let act: NightAction = {
      ...(nextActions[partner.id] || createDefaultNightAction(partner, state.seats)),
    };
    let reply = '';

    if (command === 'ask_should_act') {
      if (partner.role === 'reviver' && partner.coins < 3) {
        act = { ...act, targetId: null, skip: true };
        reply = `I only have ${partner.coins}/3 coins—holding back until I can afford a revival.`;
      } else if (
        partner.difficulty !== 'easy' &&
        state.round === 1 &&
        Math.random() < 0.25 &&
        partner.role !== 'mafia' &&
        partner.role !== 'cleaner' &&
        partner.role !== 'daredevil'
      ) {
        act = { ...act, targetId: null, secondaryTargetId: null, burnerMove: 'spray', skip: true };
        reply =
          'Maybe we play it safe tonight and read the morning table first. Holding off unless you tell me to go.';
      } else {
        act.skip = false;
        if (act.targetId === null && partner.role !== 'fire_goose' && act.burnerMove !== 'ignite') {
          act = decideBotAction(partner, state.seats, state.round, nextActions, avoidIds);
        }
        reply = `We should move tonight—waiting just helps the other side. Staying on ${describeNightAction(act, state.seats, partner.role)}.`;
      }
    } else if (command === 'tell_go') {
      if (
        act.skip ||
        (ROLES[partner.role].nightActionLabel &&
          act.targetId === null &&
          act.burnerMove !== 'ignite' &&
          partner.role !== 'fire_goose')
      ) {
        act = decideBotAction(partner, state.seats, state.round, nextActions, avoidIds);
      }
      if (partner.role === 'reviver' && partner.coins < 3) {
        act.skip = true;
        reply = `Need 3 coins to revive (currently at ${partner.coins}/3).`;
      } else if (partner.role === 'fire_goose' && !state.seats.some((s) => s.alive && !s.doused)) {
        act.skip = true;
        reply = 'Everyone alive is already soaked—nothing left to gamble!';
      } else {
        act.skip = false;
        reply = ROLES[partner.role].nightActionLabel
          ? `Copy that. Locking in: ${describeNightAction(act, state.seats, partner.role)}.`
          : 'Got it—I will push hard when sunrise hits.';
      }
    } else if (command === 'tell_hold') {
      act = { ...act, targetId: null, secondaryTargetId: null, burnerMove: 'spray', skip: true };
      reply = ROLES[partner.role].nightActionLabel
        ? 'Understood. Standing down and skipping my move tonight.'
        : 'Copy—I will keep my head down and stay quiet tomorrow.';
    } else if (command === 'suggest_target' && suggestedSeat) {
      if (partner.role === 'fire_goose') {
        reply = 'My nozzle spins blind—I cannot aim my gamble at a specific seat!';
      } else if (
        suggestedSeat.id === partner.id &&
        partner.role !== 'doc' &&
        !(partner.role === 'soaker' && suggestedSeat.doused)
      ) {
        reply = 'Cannot target myself—pick someone else at the table.';
      } else if (partner.role === 'reviver' && (suggestedSeat.alive || partner.coins < 3)) {
        reply =
          partner.coins < 3
            ? `Need 3 coins to revive anyone (have ${partner.coins}/3).`
            : 'I can only revive a dead player!';
      } else if (partner.role === 'soaker') {
        if (suggestedSeat.doused) {
          act.skip = false;
          act.soakerMove = 'wipe';
          act.targetId = suggestedSeat.id;
          reply = `On it—wiping gasoline off ${suggestedSeat.name} before ignition.`;
        } else if (partner.storedGas > 0) {
          act.skip = false;
          act.soakerMove = 'spray';
          act.targetId = suggestedSeat.id;
          reply = `Using 1 stored gas to spray ${suggestedSeat.name} tonight.`;
        } else {
          reply = `${suggestedSeat.name} is dry and I have 0 stored gas to spray them!`;
        }
      } else {
        act.skip = false;
        act.burnerMove = 'spray';
        if (partner.role === 'hacker') {
          if (act.targetId !== suggestedSeat.id && act.secondaryTargetId !== suggestedSeat.id) {
            act.secondaryTargetId = act.targetId;
            act.targetId = suggestedSeat.id;
          }
        } else {
          act.targetId = suggestedSeat.id;
          act.secondaryTargetId = null;
        }
        reply = `Switching my target to ${suggestedSeat.name} for tonight.`;
      }
    } else if (command === 'split_targets') {
      if (partner.role === 'fire_goose') {
        reply = 'Cannot aim my gamble—it picks a random non-sprayed seat!';
      } else {
        act = {
          ...decideBotAction(partner, state.seats, state.round, nextActions, avoidIds),
          skip: false,
        };
        reply = `Good call—covering ${describeNightAction(act, state.seats, partner.role)} so we split our targets.`;
      }
    } else if (command === 'burner_ignite') {
      if (partner.role !== 'burner') {
        reply = 'Only a Burner carries the matches to ignite!';
      } else {
        const sprayedCount = state.seats.filter((s) => s.alive && s.doused).length;
        if (sprayedCount > 0) {
          act = { ...act, targetId: null, secondaryTargetId: null, burnerMove: 'ignite', skip: false };
          reply = `Match is lit—igniting all ${sprayedCount} sprayed seat(s) before dawn.`;
        } else {
          act = {
            ...decideBotAction(partner, state.seats, state.round, nextActions, avoidIds),
            burnerMove: 'spray',
          };
          reply = 'Nobody is sprayed with gas yet! Spraying a fresh target instead.';
        }
      }
    } else if (command === 'burner_spray_only') {
      if (partner.role === 'burner') {
        act = {
          ...decideBotAction(partner, state.seats, state.round, nextActions, avoidIds),
          burnerMove: 'spray',
          skip: false,
        };
        reply = `Holding the match for now—I will spray ${state.seats.find((s) => s.id === act.targetId)?.name ?? 'another seat'} instead.`;
      } else if (partner.role === 'soaker') {
        act = {
          ...decideBotAction(partner, state.seats, state.round, nextActions, avoidIds),
        };
        reply = `Standing ready to handle gas: ${describeNightAction(act, state.seats, 'soaker')}.`;
      } else if (partner.role === 'fire_goose') {
        reply = 'Spinning the wild nozzle—whoever catches gas catches it!';
      }
    }

    nextActions[partner.id] = act;
    if (act.targetId !== null) avoidIds.add(act.targetId);
    if (reply) {
      whispers.push({
        id: makeId(),
        speakerId: partner.id,
        speakerName: partner.name,
        text: reply,
      });
    }
  }

  return {
    ...state,
    botNightActions: nextActions,
    nightWhispers: whispers,
  };
}

export function checkWinner(seats: Seat[]): { winner: GameState['winner']; reason: string } {
  const alive = seats.filter((s) => s.alive);
  const syndicateThreats = alive.filter(
    (s) => s.role === 'mafia' || s.role === 'daredevil' || s.role === 'cleaner',
  );
  const syndicate = alive.filter((s) => isSyndicate(s));
  const murder = alive.filter((s) => s.role === 'murder');
  const burners = alive.filter((s) => s.role === 'burner');
  const fireClan = alive.filter((s) => isFireClan(s.role));
  const town = alive.filter((s) => ROLES[s.role].faction === 'TOWN');
  const unalliedReviver = alive.filter((s) => s.role === 'reviver' && !s.alliedWithMafia);

  if (alive.length === 0) {
    return {
      winner: 'BURNER',
      reason: 'Nobody survived the final night—ashes claimed the city.',
    };
  }

  if (fireClan.length > 0 && town.length === 0 && syndicateThreats.length === 0 && murder.length === 0) {
    return {
      winner: 'BURNER',
      reason: 'Every rival faction has turned to cinders. The Fire Clan owns the night.',
    };
  }

  if (murder.length > 0 && town.length === 0 && syndicateThreats.length === 0 && burners.length === 0) {
    return {
      winner: 'MURDER',
      reason: 'With no law or syndicate left standing, the Murderer walks free.',
    };
  }

  const nonSyndicateCount = alive.length - syndicate.length;
  if (
    syndicateThreats.length > 0 &&
    murder.length === 0 &&
    burners.length === 0 &&
    syndicate.length >= nonSyndicateCount
  ) {
    return {
      winner: 'MAFIA',
      reason: 'The Syndicate controls the majority of seats at the table.',
    };
  }

  if (alive.length === unalliedReviver.length && unalliedReviver.length > 0) {
    return {
      winner: 'REVIVER',
      reason: 'Every faction fell while the Reviver held the final coins at the table.',
    };
  }

  if (syndicateThreats.length === 0 && murder.length === 0 && burners.length === 0) {
    return {
      winner: 'TOWN',
      reason: 'All Syndicate members, Murderers, and Burners have been brought down. Order is restored.',
    };
  }

  return { winner: null, reason: '' };
}

function getEffectiveRole(seat: Seat, action?: NightAction): RoleId {
  if (seat.role === 'gambler' && action?.gamblerRolledRole) {
    return action.gamblerRolledRole;
  }
  return seat.role;
}

export function resolveNight(state: GameState): GameState {
  const pendingClean = state.pendingNightClean;
  const pendingSoak = state.pendingNightSoak;
  let seats: Seat[];
  let logs: LogEntry[];
  let actions: Record<number, NightAction>;
  let previouslyHiddenDeadIds: Set<number>;
  let revivedSeats: Seat[];
  let killedList: { seat: Seat; cause: string; deathCause: Exclude<DeathCause, null> }[] = [];
  let savedCount: number;

  if (pendingClean) {
    seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion }, copHistory: [...s.copHistory] }));
    logs = [...state.logs];
    actions = { ...pendingClean.nightActions };
    previouslyHiddenDeadIds = new Set(pendingClean.previouslyHiddenDeadIds);
    revivedSeats = pendingClean.revivedIds
      .map((id) => seats.find((s) => s.id === id))
      .filter((s): s is Seat => Boolean(s));
    killedList = pendingClean.killedList
      .map((entry) => {
        const seat = seats.find((s) => s.id === entry.seatId);
        return seat ? { seat, cause: entry.cause, deathCause: entry.deathCause } : null;
      })
      .filter((x): x is { seat: Seat; cause: string; deathCause: Exclude<DeathCause, null> } => Boolean(x));
    savedCount = pendingClean.savedCount;

    const human = seats[state.humanSeatId];
    if (state.nightSelection.skip && !pendingClean.gamblerUsedCleaner) {
      actions[human.id] = {
        ...createDefaultNightAction(human, seats),
        skip: true,
        gamblerRolledRole: pendingClean.gamblerUsedCleaner ? 'cleaner' : undefined,
      };
      logs.push({
        id: makeId(),
        round: state.round,
        phase: 'DAWN',
        kind: 'private',
        text: 'You held back and left the bodies untouched tonight.',
      });
    } else {
      actions[human.id] = {
        ...createDefaultNightAction(human, seats),
        targetId: state.nightSelection.targetId,
        skip: false,
        gamblerRolledRole: pendingClean.gamblerUsedCleaner ? 'cleaner' : undefined,
      };
    }
  } else {
    if (pendingSoak) {
      seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion }, copHistory: [...s.copHistory] }));
      logs = [...state.logs];
      actions = { ...pendingSoak.nightActions };
      previouslyHiddenDeadIds = new Set(pendingSoak.previouslyHiddenDeadIds);
      revivedSeats = pendingSoak.revivedIds
        .map((id) => seats.find((s) => s.id === id))
        .filter((s): s is Seat => Boolean(s));
      savedCount = pendingSoak.savedCount;

      const human = seats[state.humanSeatId];
      if (state.nightSelection.skip && !pendingSoak.gamblerUsedSoaker) {
        actions[human.id] = {
          ...createDefaultNightAction(human, seats),
          skip: true,
          gamblerRolledRole: pendingSoak.gamblerUsedSoaker ? 'soaker' : undefined,
        };
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text: 'You held back and left the gasoline untouched tonight.',
        });
      } else {
        actions[human.id] = {
          ...createDefaultNightAction(human, seats),
          targetId: state.nightSelection.targetId,
          soakerMove: state.nightSelection.soakerMove,
          skip: false,
          gamblerRolledRole: pendingSoak.gamblerUsedSoaker ? 'soaker' : undefined,
        };
      }
    } else {
      previouslyHiddenDeadIds = new Set(
        state.seats.filter((s) => !s.alive && !s.deathRevealed).map((s) => s.id),
      );
      seats = state.seats.map((s) => ({
        ...s,
        suspicion: { ...s.suspicion },
        copHistory: [...s.copHistory],
        deathHiddenForDay: false,
        protectedTonight: false,
        roleblockedTonight: false,
        savedTonight: false,
        revivedTonight: false,
        hasSpokenToday: false,
        votedFor: null,
      }));
      logs = [...state.logs];
      actions = {};
      savedCount = 0;

      for (const s of seats) {
        if (!s.alive) continue;
        if (s.isHuman) {
          if (s.role === 'gambler') {
            if (state.gamblerNightState && state.gamblerNightState.hasValidMove && !state.nightSelection.skip) {
              actions[s.id] = {
                ...state.nightSelection,
                skip: false,
                gamblerRolledRole: state.gamblerNightState.rolledRole,
              };
            } else {
              actions[s.id] = {
                ...createDefaultNightAction(s, seats),
                skip: true,
                gamblerRolledRole: state.gamblerNightState?.rolledRole ?? null,
              };
              if (!state.gamblerNightState) {
                logs.push({
                  id: makeId(),
                  round: state.round,
                  phase: 'DAWN',
                  kind: 'private',
                  text: 'You chose to pass on gambling tonight.',
                });
              }
            }
          } else if (state.nightSelection.skip) {
            actions[s.id] = { ...createDefaultNightAction(s, seats), skip: true };
            if (ROLES[s.role].nightActionLabel) {
              logs.push({
                id: makeId(),
                round: state.round,
                phase: 'DAWN',
                kind: 'private',
                text: 'You chose to hold back and skip your night action.',
              });
            }
          } else {
            actions[s.id] = { ...state.nightSelection, skip: false };
          }
        } else {
          actions[s.id] =
            state.botNightActions[s.id] || decideBotAction(s, seats, state.round, actions);
        }
      }

      // 1. Siren & Hacker roleblocks
      for (const actor of seats) {
        if (!actor.alive) continue;
        const effRole = getEffectiveRole(actor, actions[actor.id]);
        if (effRole !== 'siren' && effRole !== 'hacker') continue;
        const act = actions[actor.id];
        if (!act || act.skip) continue;

        const targets =
          effRole === 'hacker'
            ? [act.targetId, act.secondaryTargetId].filter((id): id is number => id !== null)
            : act.targetId !== null
              ? [act.targetId]
              : [];
        const blockedNames: string[] = [];

        for (const tid of targets) {
          const target = seats.find((s) => s.id === tid && s.alive);
          if (!target) continue;
          target.roleblockedTonight = true;
          blockedNames.push(target.name);
          if (target.isHuman) {
            logs.push({
              id: makeId(),
              round: state.round,
              phase: 'DAWN',
              kind: 'private',
              text:
                effRole === 'hacker'
                  ? 'Your encrypted comms were scrambled by a Hacker—your night ability was shut down.'
                  : 'A Siren kept you distracted until dawn—your night ability was canceled.',
            });
          }
        }
        if (actor.isHuman && blockedNames.length > 0) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text:
              effRole === 'hacker'
                ? `You disabled any night abilities for ${blockedNames.join(' and ')} until dawn.`
                : `You distracted ${blockedNames[0]} through the night, blocking their move.`,
          });
        }
      }

      // 2. Doc protections
      for (const actor of seats) {
        if (!actor.alive || actor.roleblockedTonight) continue;
        const effRole = getEffectiveRole(actor, actions[actor.id]);
        if (effRole !== 'doc') continue;
        const act = actions[actor.id];
        if (!act || act.skip || act.targetId === null) continue;
        const target = seats.find((s) => s.id === act.targetId && s.alive);
        if (target) {
          target.protectedTonight = true;
          if (actor.isHuman) {
            logs.push({
              id: makeId(),
              round: state.round,
              phase: 'DAWN',
              kind: 'private',
              text: `You stood watch over ${target.isHuman ? 'yourself' : target.name} through the night.`,
            });
          }
        }
      }

      // 3. Reviver alliance & revives
      revivedSeats = [];
      const humanSeatInit = seats[state.humanSeatId];
      for (const actor of seats) {
        if (!actor.alive) continue;
        const effRole = getEffectiveRole(actor, actions[actor.id]);
        if (effRole !== 'reviver') continue;

        if (
          actor.role === 'reviver' &&
          !actor.isHuman &&
          !actor.alliedWithMafia &&
          state.round >= 2 &&
          !actor.roleblockedTonight &&
          seats.some((s) => s.alive && (s.role === 'mafia' || s.role === 'cleaner' || s.role === 'daredevil')) &&
          Math.random() < 0.4
        ) {
          actor.alliedWithMafia = true;
          for (const s of seats) {
            if (s.id !== actor.id && isSyndicate(s)) {
              actor.suspicion[s.id] = 0;
              s.suspicion[actor.id] = 0;
            }
          }
          if (isSyndicate(humanSeatInit)) {
            logs.push({
              id: makeId(),
              round: state.round,
              phase: 'DAWN',
              kind: 'private',
              text: `Syndicate Intel: Reviver ${actor.name} quietly formed an alliance with the Mafia!`,
            });
          }
        }

        if (actor.roleblockedTonight || actor.coins < 3) continue;
        const act = actions[actor.id];
        if (!act || act.skip || act.targetId === null) continue;
        const target = seats.find((s) => s.id === act.targetId && !s.alive);
        if (target) {
          actor.coins -= 3;
          target.alive = true;
          target.deathCause = null;
          target.revivedTonight = true;
          target.doused = false;
          target.dousedDaysLeft = 0;
          target.deathHiddenForDay = false;
          target.deathRevealed = false;
          revivedSeats.push(target);
          if (actor.isHuman) {
            logs.push({
              id: makeId(),
              round: state.round,
              phase: 'DAWN',
              kind: 'private',
              text: `You spent 3 coins to bring ${target.name} back to life (${actor.coins} coin(s) left).`,
            });
          }
        }
      }

      // 4. Fire Clan Phase FIRST (Burner Spray & Fire Goose Gamble Spray) BEFORE Soaker!
      const humanSoakerViewer = seats[state.humanSeatId];
      for (const burner of seats) {
        if (!burner.alive || burner.roleblockedTonight) continue;
        const act = actions[burner.id];
        if (getEffectiveRole(burner, act) !== 'burner' || !act || act.skip) continue;
        if (act.burnerMove === 'spray' && act.targetId !== null) {
          const target = seats.find((s) => s.id === act.targetId && s.alive);
          if (target) {
            target.doused = true;
            target.dousedDaysLeft = 0;
            if (burner.isHuman) {
              logs.push({
                id: makeId(),
                round: state.round,
                phase: 'DAWN',
                kind: 'private',
                text: `You silently sprayed ${target.name} with gasoline.`,
              });
            }
          }
        }
      }

      for (const goose of seats) {
        if (!goose.alive || goose.roleblockedTonight) continue;
        const act = actions[goose.id];
        if (getEffectiveRole(goose, act) !== 'fire_goose' || !act || act.skip) continue;

        const nonSprayedAlive = seats.filter((s) => s.alive && !s.doused);
        if (nonSprayedAlive.length === 0) {
          if (goose.isHuman) {
            logs.push({
              id: makeId(),
              round: state.round,
              phase: 'DAWN',
              kind: 'private',
              text: 'You spun the Fire Goose nozzle, but every living player was already soaked in gasoline.',
            });
          }
          continue;
        }

        const victim = nonSprayedAlive[Math.floor(Math.random() * nonSprayedAlive.length)];
        victim.doused = true;
        victim.dousedDaysLeft = 0;

        if (goose.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: victim.isHuman
              ? 'Wild Nozzle! Your Fire Goose gamble sprayed gasoline right onto YOURSELF!'
              : `Fire Goose Gamble: Your random spray soaked ${victim.name} with gasoline!`,
          });
        } else if (goose.role === 'fire_goose' && isFireClan(humanSoakerViewer.role)) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `Fire Clan Intel: ${goose.name} (Fire Goose) gambled and sprayed ${victim.isHuman ? 'YOU' : victim.name}!`,
          });
        }
      }

      // Bot Soakers react AFTER Fire Clan sprays so they can immediately wipe newly sprayed teammates
      const humanWhisperHeld = state.nightWhispers.some(
        (w) => w.speakerId === humanSoakerViewer.id && w.text.includes('Hold back tonight'),
      );
      for (const botSoaker of seats) {
        if (botSoaker.isHuman || !botSoaker.alive || botSoaker.roleblockedTonight) continue;
        if (botSoaker.role !== 'soaker' || humanWhisperHeld) continue;
        const fireClanDoused = seats.filter((s) => s.alive && isFireClan(s.role) && s.doused);
        if (fireClanDoused.length > 0) {
          const priorityTarget = fireClanDoused.find((s) => s.id === botSoaker.id) ?? fireClanDoused[0];
          actions[botSoaker.id] = {
            ...createDefaultNightAction(botSoaker, seats),
            targetId: priorityTarget.id,
            soakerMove: 'wipe',
            skip: false,
          };
        }
      }

      // Pause if Human is Soaker (or Gambler rolled Soaker) so they can act AFTER Fire Clan sprays
      const humanEffInit = getEffectiveRole(humanSeatInit, actions[humanSeatInit.id]);
      if (
        humanSeatInit.alive &&
        !humanSeatInit.roleblockedTonight &&
        !actions[humanSeatInit.id]?.skip &&
        humanEffInit === 'soaker'
      ) {
        const anyDousedNow = seats.some((s) => s.alive && s.doused);
        const canSprayNow =
          humanSeatInit.storedGas > 0 &&
          seats.some((s) =>
            humanSeatInit.role === 'gambler'
              ? s.alive && !s.isHuman && !s.doused
              : s.alive && !isFireClan(s.role) && !s.doused,
          );
        if (anyDousedNow || canSprayNow) {
          const nextSoakMove: 'wipe' | 'spray' = anyDousedNow ? 'wipe' : 'spray';
          return {
            ...state,
            seats,
            logs,
            gamblerNightState: undefined,
            nightSelection: {
              ...createDefaultNightAction(humanSeatInit, seats),
              targetId: null,
              soakerMove: nextSoakMove,
              skip: false,
              gamblerRolledRole: humanSeatInit.role === 'gambler' ? 'soaker' : undefined,
            },
            pendingNightSoak: {
              nightActions: actions,
              previouslyHiddenDeadIds: Array.from(previouslyHiddenDeadIds),
              revivedIds: revivedSeats.map((s) => s.id),
              savedCount,
              gamblerUsedSoaker: humanSeatInit.role === 'gambler',
            },
          };
        }
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text: 'Fire Clan finished spraying, leaving nobody soaked and 0 stored gas for you to use.',
        });
      }
    }

    // 5. Execute Soaker (AFTER Fire Clan sprays, BEFORE Burner Ignite & Kills)
    const humanViewerSoak = seats[state.humanSeatId];
    for (const soaker of seats) {
      if (!soaker.alive || soaker.roleblockedTonight) continue;
      const act = actions[soaker.id];
      if (getEffectiveRole(soaker, act) !== 'soaker' || !act || act.skip) continue;
      if (act.soakerMove !== 'spray' || soaker.storedGas <= 0 || act.targetId === null) continue;

      const target = seats.find((s) => s.id === act.targetId && s.alive);
      if (target) {
        soaker.storedGas -= 1;
        target.doused = true;
        target.dousedDaysLeft = 0;
        if (soaker.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `You sprayed ${target.name} with stored gasoline (${soaker.storedGas} stored left).`,
          });
        }
      }
    }

    for (const soaker of seats) {
      if (!soaker.alive || soaker.roleblockedTonight) continue;
      const act = actions[soaker.id];
      if (getEffectiveRole(soaker, act) !== 'soaker' || !act || act.skip) continue;
      if (act.soakerMove !== 'wipe' || act.targetId === null) continue;

      const target = seats.find((s) => s.id === act.targetId && s.alive);
      if (target && target.doused) {
        target.doused = false;
        target.dousedDaysLeft = 0;
        soaker.storedGas += 1;
        if (soaker.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `You wiped gasoline off ${target.isHuman ? 'yourself' : target.name} and stored +1 gas (${soaker.storedGas} stored).`,
          });
        } else if (soaker.role === 'soaker' && isFireClan(humanViewerSoak.role)) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `Fire Clan Intel: ${soaker.name} (Soaker) wiped gasoline off ${target.isHuman ? 'you' : target.name} before ignition.`,
          });
        }
      } else if (soaker.isHuman && target) {
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text: `${target.isHuman ? 'You' : target.name} had no gasoline left to wipe tonight.`,
        });
      }
    }

    // 6. Lethal Strikes: Mafia (or Cleaner if Last Mafia), Gambler-Mafia, Murder, Daredevil Russian Roulette
    killedList = [];

    const registerStrike = (
      targetId: number | null,
      cause: string,
      deathCause: Exclude<DeathCause, null>,
    ): 'killed' | 'saved' | 'invalid' => {
      if (targetId === null) return 'invalid';
      const target = seats.find((s) => s.id === targetId && s.alive);
      if (!target) return 'invalid';
      if (target.protectedTonight) {
        savedCount++;
        target.savedTonight = true;
        if (target.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'save',
            text: 'Someone tried to take you out before dawn, but the Doc pulled you back from the edge.',
          });
        }
        return 'saved';
      }
      if (!killedList.some((k) => k.seat.id === target.id)) {
        killedList.push({ seat: target, cause, deathCause });
      }
      return 'killed';
    };

    const realMafias = seats.filter(
      (s) =>
        s.alive &&
        s.role === 'mafia' &&
        !s.roleblockedTonight &&
        actions[s.id] &&
        !actions[s.id].skip &&
        actions[s.id].targetId !== null,
    );
    if (realMafias.length > 0) {
      const humanMaf = realMafias.find((s) => s.isHuman);
      const hitTargetId = humanMaf ? actions[humanMaf.id].targetId : actions[realMafias[0].id].targetId;
      registerStrike(hitTargetId, 'Syndicate hit', 'mafia_hit');
    } else {
      const lastMafiaCleaners = seats.filter(
        (s) =>
          isCleanerActingAsLastMafia(s, seats) &&
          !s.roleblockedTonight &&
          actions[s.id] &&
          !actions[s.id].skip &&
          actions[s.id].targetId !== null,
      );
      if (lastMafiaCleaners.length > 0) {
        const humanLastMaf = lastMafiaCleaners.find((s) => s.isHuman);
        const hitTargetId = humanLastMaf
          ? actions[humanLastMaf.id].targetId
          : actions[lastMafiaCleaners[0].id].targetId;
        registerStrike(hitTargetId, 'Syndicate hit (Last Mafia)', 'mafia_hit');
      }
    }

    for (const actor of seats) {
      if (!actor.alive || actor.role !== 'gambler' || actor.roleblockedTonight) continue;
      const act = actions[actor.id];
      if (!act || act.skip || act.gamblerRolledRole !== 'mafia' || act.targetId === null) continue;
      registerStrike(act.targetId, 'Syndicate-style strike', 'mafia_hit');
    }

    for (const actor of seats) {
      if (!actor.alive || actor.roleblockedTonight) continue;
      const effRole = getEffectiveRole(actor, actions[actor.id]);
      if (effRole !== 'murder') continue;
      const act = actions[actor.id];
      if (act && !act.skip && act.targetId !== null) {
        registerStrike(act.targetId, 'Lone Murder strike', 'murder_strike');
      }
    }

    for (const actor of seats) {
      if (!actor.alive || actor.roleblockedTonight) continue;
      const effRole = getEffectiveRole(actor, actions[actor.id]);
      if (effRole !== 'daredevil') continue;
      const act = actions[actor.id];
      if (!act || act.skip || act.targetId === null) continue;

      const target = seats.find((s) => s.id === act.targetId && s.alive);
      if (!target) continue;

      const actorAlreadyStruck = killedList.some((k) => k.seat.id === actor.id);
      const targetAlreadyStruck = killedList.some((k) => k.seat.id === target.id);
      if (actorAlreadyStruck) {
        if (actor.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'death',
            text: `Russian Roulette aborted: an earlier night attack took you out before the chamber fired on ${target.name}.`,
          });
        }
        continue;
      }
      if (targetAlreadyStruck) {
        if (actor.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `Russian Roulette: ${target.name} was already struck down in the dark—no need to keep pulling the trigger.`,
          });
        }
        continue;
      }

      let shots = 0;
      let outcome: 'self_dead' | 'target_dead' | 'both_saved' = 'target_dead';
      let actorShieldLogged = false;
      let targetShieldLogged = false;
      let resolved = false;

      for (let i = 0; i < 2000; i++) {
        shots++;
        const roll = Math.random();
        if (roll < 0.08) {
          if (actor.protectedTonight) {
            if (!actorShieldLogged) {
              actorShieldLogged = true;
              registerStrike(actor.id, 'Daredevil Russian roulette (self-hit)', 'daredevil_roulette');
            }
            if (target.protectedTonight && targetShieldLogged) {
              outcome = 'both_saved';
              resolved = true;
              break;
            }
            continue;
          }
          registerStrike(
            actor.id,
            'Daredevil Russian roulette (self-hit)',
            'daredevil_roulette',
          );
          outcome = 'self_dead';
          resolved = true;
          break;
        }
        if (roll < 0.28) {
          if (target.protectedTonight) {
            if (!targetShieldLogged) {
              targetShieldLogged = true;
              registerStrike(target.id, 'Daredevil Russian roulette', 'daredevil_roulette');
            }
            if (actor.protectedTonight && actorShieldLogged) {
              outcome = 'both_saved';
              resolved = true;
              break;
            }
            continue;
          }
          registerStrike(
            target.id,
            'Daredevil Russian roulette',
            'daredevil_roulette',
          );
          outcome = 'target_dead';
          resolved = true;
          break;
        }
      }

      if (!resolved) {
        if (actor.protectedTonight && target.protectedTonight) {
          if (!actorShieldLogged) {
            registerStrike(actor.id, 'Daredevil Russian roulette (self-hit)', 'daredevil_roulette');
          }
          if (!targetShieldLogged) {
            registerStrike(target.id, 'Daredevil Russian roulette', 'daredevil_roulette');
          }
          outcome = 'both_saved';
        } else if (target.protectedTonight) {
          registerStrike(actor.id, 'Daredevil Russian roulette (self-hit)', 'daredevil_roulette');
          outcome = 'self_dead';
        } else if (actor.protectedTonight) {
          registerStrike(target.id, 'Daredevil Russian roulette', 'daredevil_roulette');
          outcome = 'target_dead';
        } else if (Math.random() < 0.08 / 0.28) {
          registerStrike(actor.id, 'Daredevil Russian roulette (self-hit)', 'daredevil_roulette');
          outcome = 'self_dead';
        } else {
          registerStrike(target.id, 'Daredevil Russian roulette', 'daredevil_roulette');
          outcome = 'target_dead';
        }
      }

      if (actor.isHuman) {
        const msg =
          outcome === 'self_dead'
            ? targetShieldLogged
              ? `Russian Roulette (${shots} pull${shots === 1 ? '' : 's'}): Doc shielded ${target.name}, so you kept shooting until the 8% chamber hit you!`
              : `Russian Roulette (${shots} pull${shots === 1 ? '' : 's'}): The 8% chamber fired back on you against ${target.name}!`
            : outcome === 'both_saved'
              ? `Russian Roulette (${shots} pull${shots === 1 ? '' : 's'}): Docs protected both you and ${target.name}, sparing everyone tonight.`
              : actorShieldLogged
                ? `Russian Roulette (${shots} pull${shots === 1 ? '' : 's'}): Doc saved you from a misfire, and you kept shooting until ${target.name} fell!`
                : `Russian Roulette (${shots} pull${shots === 1 ? '' : 's'}): ${target.name} took the fatal chamber—you walked away unscathed.`;
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: outcome === 'self_dead' ? 'death' : outcome === 'both_saved' ? 'save' : 'private',
          text: msg,
        });
      }
    }

    for (const k of killedList) {
      k.seat.alive = false;
      k.seat.deathCause = k.deathCause;
    }

    // 7. Burner Ignite (runs AFTER Soaker wiped!)
    const burnedSeats: Seat[] = [];
    const igniters = seats.filter((s) => {
      if (!s.alive || s.roleblockedTonight) return false;
      const act = actions[s.id];
      return getEffectiveRole(s, act) === 'burner' && act && !act.skip && act.burnerMove === 'ignite';
    });
    if (igniters.length > 0) {
      const soaked = seats.filter((s) => s.alive && s.doused);
      for (const victim of soaked) {
        victim.doused = false;
        victim.dousedDaysLeft = 0;
        burnedSeats.push(victim);
      }
      if (igniters.some((b) => b.isHuman)) {
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text:
            soaked.length > 0
              ? `You struck the match—${soaked.length} sprayed seat(s) went up in flames.`
              : 'You struck the match, but nobody was sprayed with gas.',
        });
      }
    }

    for (const victim of burnedSeats) {
      victim.alive = false;
      victim.deathCause = 'burner_inferno';
      if (!killedList.some((k) => k.seat.id === victim.id)) {
        killedList.push({ seat: victim, cause: 'Burner inferno', deathCause: 'burner_inferno' });
      }
    }

    // 8. Cleaner runs LAST (after Mafia, Daredevil, Murder, AND Fire Clan Inferno!)
    const humanSeat = seats[state.humanSeatId];
    const humanEffRole = getEffectiveRole(humanSeat, actions[humanSeat.id]);
    const humanActingLastMafia =
      humanSeat.role === 'cleaner' &&
      !actions[humanSeat.id]?.gamblerRolledRole &&
      isCleanerActingAsLastMafia(humanSeat, seats);

    if (
      humanSeat.alive &&
      !humanSeat.roleblockedTonight &&
      !actions[humanSeat.id]?.skip &&
      !humanActingLastMafia &&
      (humanSeat.role === 'cleaner' || humanEffRole === 'cleaner')
    ) {
      const hasAnyDeadUnrevealed = seats.some((s) => !s.alive && !s.deathRevealed);
      if (humanSeat.role === 'cleaner' || hasAnyDeadUnrevealed) {
        return {
          ...state,
          seats,
          logs,
          gamblerNightState: undefined,
          pendingNightSoak: undefined,
          nightSelection: {
            ...createDefaultNightAction(humanSeat, seats),
            targetId: null,
            skip: false,
          },
          pendingNightClean: {
            nightActions: actions,
            previouslyHiddenDeadIds: Array.from(previouslyHiddenDeadIds),
            revivedIds: revivedSeats.map((s) => s.id),
            killedList: killedList.map((k) => ({
              seatId: k.seat.id,
              cause: k.cause,
              deathCause: k.deathCause,
            })),
            savedCount,
            gamblerUsedCleaner: humanSeat.role === 'gambler' && humanEffRole === 'cleaner',
          },
        };
      }
      if (humanSeat.role === 'gambler' && humanEffRole === 'cleaner') {
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text: 'You drew Cleaner tonight, but no dead unrevealed bodies existed after strikes and fires.',
        });
      }
    }
  }

  // 9. Execute Cleaner hides (permanent Cleaner when NOT acting as Last Mafia, & Gambler-Cleaner)
  const humanViewer = seats[state.humanSeatId];
  for (const actor of seats) {
    if (!actor.alive || actor.roleblockedTonight) continue;
    const effRole = getEffectiveRole(actor, actions[actor.id]);
    if (effRole !== 'cleaner') continue;
    if (
      actor.role === 'cleaner' &&
      !actions[actor.id]?.gamblerRolledRole &&
      isCleanerActingAsLastMafia(actor, seats)
    ) {
      continue;
    }
    const act = actions[actor.id];
    if (!act || act.skip) continue;

    let body = act.targetId !== null ? seats.find((s) => s.id === act.targetId) : undefined;
    if (!actor.isHuman && (!body || body.alive || body.deathRevealed || body.deathHiddenForDay)) {
      const fromTonight = killedList.find(
        (k) => !k.seat.alive && !k.seat.deathRevealed && !k.seat.deathHiddenForDay,
      )?.seat;
      const anyDead = seats.find((s) => !s.alive && !s.deathRevealed && !s.deathHiddenForDay);
      body = fromTonight ?? anyDead;
    }

    if (body && !body.alive) {
      body.deathHiddenForDay = true;
      body.deathRevealed = false;
      if (actor.role === 'gambler') {
        if (actor.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `Gambler Cleaner: You concealed ${body.name}'s body from the table for today.`,
          });
        }
      } else if (isSyndicate(humanViewer)) {
        logs.push({
          id: makeId(),
          round: state.round,
          phase: 'DAWN',
          kind: 'private',
          text: `Syndicate Clean: ${body.name}'s death is hidden from the table for today. Clean them again tonight to keep it hidden tomorrow.`,
        });
      }
    } else if (body && actor.isHuman) {
      logs.push({
        id: makeId(),
        round: state.round,
        phase: 'DAWN',
        kind: 'private',
        text: `You staked out ${body.name}'s seat, but they survived the night so there was no body to hide.`,
      });
    }
  }

  // 10. Reviver Coin Ledger (permanent Revivers)
  if (killedList.length > 0) {
    for (const s of seats) {
      if (s.alive && s.role === 'reviver') {
        s.coins += killedList.length;
        if (s.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAWN',
            kind: 'private',
            text: `Coin Ledger: +${killedList.length} coin(s) earned from tonight's deaths (Total: ${s.coins}).`,
          });
        }
      }
    }
  }

  // 9. Reveal expired hidden corpses & newly fallen un-hidden victims
  const expiredHidden: Seat[] = [];
  for (const s of seats) {
    if (!s.alive && previouslyHiddenDeadIds.has(s.id) && !s.deathHiddenForDay) {
      s.deathRevealed = true;
      expiredHidden.push(s);
    }
  }

  const newlyVisibleKills: typeof killedList = [];
  for (const k of killedList) {
    if (!k.seat.deathHiddenForDay) {
      k.seat.deathRevealed = true;
      newlyVisibleKills.push(k);
    }
  }

  // 10. Cop Investigations
  for (const actor of seats) {
    if (!actor.alive || actor.roleblockedTonight) continue;
    const act = actions[actor.id];
    if (getEffectiveRole(actor, act) !== 'cop' || !act || act.skip || act.targetId === null) continue;
    const target = seats.find((s) => s.id === act.targetId);
    if (!target) continue;

    const suspicious = isNightRoleSuspect(target);
    actor.copHistory.push({
      targetId: target.id,
      targetName: target.name,
      suspicious,
      night: state.round,
    });
    if (!actor.isHuman) {
      if (!suspicious) {
        actor.suspicion[target.id] = Math.max(0, (actor.suspicion[target.id] || 15) - 25);
      } else {
        actor.suspicion[target.id] = (actor.suspicion[target.id] || 20) + 60;
      }
    } else {
      logs.push({
        id: makeId(),
        round: state.round,
        phase: 'DAWN',
        kind: 'private',
        text: suspicious
          ? `Case File Check: ${target.name} smells like trouble—SUSPICIOUS (Syndicate / Fire Clan / Murder).`
          : `Case File Check: ${target.name} came back CLEAR.`,
      });
    }
  }

  // 11. Dawn Headlines & Logs
  let dawnHeadline = 'A Quiet Sunrise';
  let dawnSubtext = 'Nobody perished overnight. The table eyes each other over cold coffee.';

  for (const rev of revivedSeats) {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'DAWN',
      kind: 'save',
      text: `Miraculous Return: ${rev.name} walked back to the table alive before dawn!`,
    });
  }

  const totalRevealed = newlyVisibleKills.length + expiredHidden.length;
  if (totalRevealed > 0) {
    const namesWithRole = [
      ...newlyVisibleKills.map((k) => `${k.seat.name} (${ROLES[k.seat.role].name})`),
      ...expiredHidden.map((s) => `${s.name} (${ROLES[s.role].name})`),
    ];
    if (newlyVisibleKills.some((k) => k.cause === 'Burner inferno')) {
      dawnHeadline = `Ashes at Sunrise (${totalRevealed} Lost)`;
      dawnSubtext = `The block woke to smoke and sirens: ${namesWithRole.join(', ')} found dead.`;
    } else if (totalRevealed === 1) {
      dawnHeadline = `${newlyVisibleKills[0]?.seat.name ?? expiredHidden[0].name} Found Cold`;
      dawnSubtext = `Casualty discovered: ${namesWithRole[0]}.`;
    } else {
      dawnHeadline = `${totalRevealed} Bodies Before Dawn`;
      dawnSubtext = `Casualties: ${namesWithRole.join(', ')}.`;
    }

    for (const k of newlyVisibleKills) {
      logs.push({
        id: makeId(),
        round: state.round,
        phase: 'DAWN',
        kind: 'death',
        text: `${k.seat.name} was eliminated overnight (${k.cause}). Role revealed: ${ROLES[k.seat.role].name}.`,
      });
    }
    for (const s of expiredHidden) {
      logs.push({
        id: makeId(),
        round: state.round,
        phase: 'DAWN',
        kind: 'death',
        text: `Cover Expired: ${s.name}'s corpse was finally discovered at sunrise! Role revealed: ${ROLES[s.role].name}.`,
      });
    }
  } else if (revivedSeats.length > 0) {
    dawnHeadline = `${revivedSeats[0].name} Returned Alive`;
    dawnSubtext = 'A Reviver pulled a fallen seat back from the grave before sunrise.';
  } else {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'DAWN',
      kind: 'dawn',
      text:
        savedCount > 0
          ? 'Dawn broke with zero fatalities—someone survived a close call in the dark.'
          : 'Dawn broke quietly. Everyone at the table appears to be breathing.',
    });
  }

  const winCheck = checkWinner(seats);
  if (winCheck.winner) {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'GAME_OVER',
      kind: 'verdict',
      text: winCheck.reason,
    });
    return {
      ...state,
      phase: 'GAME_OVER',
      seats,
      logs,
      dawnHeadline,
      dawnSubtext,
      winner: winCheck.winner,
      winReason: winCheck.reason,
      gamblerNightState: undefined,
      pendingNightSoak: undefined,
      pendingNightClean: undefined,
      nightSelection: createDefaultNightAction(humanViewer, seats),
    };
  }

  const aliveBotCount = seats.filter((s) => s.alive && !s.isHuman).length;
  return {
    ...state,
    phase: 'DAWN',
    seats,
    logs,
    dawnHeadline,
    dawnSubtext,
    gamblerNightState: undefined,
    pendingNightSoak: undefined,
    pendingNightClean: undefined,
    nightSelection: createDefaultNightAction(humanViewer, seats),
    daySpeechCount: 0,
    maxDaySpeeches: Math.min(3, Math.max(1, Math.ceil(aliveBotCount / 3))),
    playerSpokeToday: !humanViewer.alive,
    currentAccusedId: null,
  };
}

export function advanceBotSpeech(state: GameState): GameState {
  const unspoken = state.seats.filter((s) => s.alive && !s.isHuman && !s.hasSpokenToday);
  if (unspoken.length === 0) return state;

  const speaker = unspoken[Math.floor(Math.random() * unspoken.length)];
  const seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion } }));
  const updatedSpeaker = seats.find((s) => s.id === speaker.id)!;
  updatedSpeaker.hasSpokenToday = true;

  const aliveOthers = seats.filter((s) => s.alive && s.id !== speaker.id);
  const revealedDead = seats.filter((s) => !s.alive && s.deathRevealed);

  let text = '';
  let accusedId = state.currentAccusedId;

  if (
    speaker.roleblockedTonight &&
    speaker.difficulty !== 'easy' &&
    ROLES[speaker.role].faction === 'TOWN' &&
    Math.random() < 0.65
  ) {
    text = formatDialogue('roleblock_note');
  } else if (speaker.role === 'cop' && speaker.copHistory.length > 0 && (speaker.difficulty !== 'easy' || Math.random() < 0.7)) {
    const check = speaker.copHistory[speaker.copHistory.length - 1];
    const target = seats.find((s) => s.id === check.targetId && (s.alive || !s.deathRevealed));
    if (target) {
      updatedSpeaker.lastClaimedRole = 'cop';
      if (check.suspicious) {
        text = formatDialogue('cop_guilty', { target: target.name });
        accusedId = target.id;
        for (const s of seats) {
          if (s.alive && s.id !== target.id) {
            s.suspicion[target.id] = (s.suspicion[target.id] || 10) + (s.difficulty === 'hard' ? 35 : 22);
          }
        }
      } else {
        text = formatDialogue('cop_clear', { target: target.name });
        for (const s of seats) {
          if (s.alive) {
            s.suspicion[target.id] = Math.max(0, (s.suspicion[target.id] || 15) - 18);
          }
        }
      }
    }
  } else if (speaker.role === 'jester' && Math.random() < 0.65) {
    text = formatDialogue('jester_bait');
    for (const s of seats) {
      if (s.alive && s.id !== speaker.id && s.difficulty !== 'hard') {
        s.suspicion[speaker.id] = (s.suspicion[speaker.id] || 15) + 12;
      }
    }
  } else if (state.currentAccusedId === speaker.id) {
    text = formatDialogue('defend');
  } else if (state.daySpeechCount === 0 && revealedDead.length === 0) {
    text = formatDialogue('morning_calm');
  } else if (state.daySpeechCount === 0 && state.dawnHeadline.includes('Ashes')) {
    text = formatDialogue('morning_burn', { count: 2 });
  } else if (state.currentAccusedId !== null && state.currentAccusedId !== speaker.id && Math.random() < 0.4) {
    const target = seats.find((s) => s.id === state.currentAccusedId && s.alive);
    if (target) {
      text = formatDialogue('agree', { target: target.name });
      updatedSpeaker.suspicion[target.id] = (updatedSpeaker.suspicion[target.id] || 15) + 15;
    }
  }

  if (!text && aliveOthers.length > 0) {
    if (
      (speaker.role === 'mafia' || speaker.role === 'cleaner' || speaker.role === 'daredevil') &&
      speaker.difficulty === 'hard' &&
      state.currentAccusedId === speaker.id &&
      Math.random() < 0.45
    ) {
      const nonSyn = aliveOthers.filter((s) => !isSyndicate(s));
      const frame = nonSyn[Math.floor(Math.random() * nonSyn.length)] || aliveOthers[0];
      updatedSpeaker.lastClaimedRole = 'cop';
      text = formatDialogue('cop_guilty', { target: frame.name });
      accusedId = frame.id;
    } else {
      const nonPartners = aliveOthers.filter((s) => !knowsPartner(speaker, s));
      const pool = nonPartners.length > 0 ? nonPartners : aliveOthers;
      const sorted = [...pool].sort((a, b) => (speaker.suspicion[b.id] || 0) - (speaker.suspicion[a.id] || 0));
      const picked =
        speaker.difficulty === 'easy'
          ? pool[Math.floor(Math.random() * pool.length)]
          : sorted[0];
      text = formatDialogue(Math.random() < 0.35 ? 'press_quiet' : 'accuse', { target: picked.name });
      accusedId = picked.id;
      for (const s of seats) {
        if (s.alive && s.id !== picked.id) {
          s.suspicion[picked.id] = (s.suspicion[picked.id] || 10) + 12;
        }
      }
    }
  }

  return {
    ...state,
    seats,
    logs: [
      ...state.logs,
      {
        id: makeId(),
        round: state.round,
        phase: 'DAY_TALK',
        kind: 'dialogue',
        speakerId: speaker.id,
        speakerName: speaker.name,
        text: text || DIALOGUE_TEMPLATES.morning_calm[0],
      },
    ],
    daySpeechCount: state.daySpeechCount + 1,
    currentAccusedId: accusedId,
  };
}

export function submitHumanSpeech(
  state: GameState,
  action: PlayerDialogueAction,
  targetId: number | null,
  text: string,
): GameState {
  const seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion } }));
  const human = seats[state.humanSeatId];
  human.hasSpokenToday = true;

  let accusedId = state.currentAccusedId;
  if ((action === 'accuse' || action === 'claim_guilty' || action === 'backup') && targetId !== null) {
    accusedId = targetId;
    for (const s of seats) {
      if (!s.alive || s.isHuman) continue;
      if (s.id === targetId) {
        s.suspicion[human.id] = (s.suspicion[human.id] || 15) + 18;
      } else if (!seats[targetId] || !knowsPartner(s, seats[targetId])) {
        s.suspicion[targetId] = (s.suspicion[targetId] || 15) + (action === 'claim_guilty' ? 28 : 16);
      }
    }
  }

  if (action === 'claim_guilty' || action === 'claim_clear') {
    human.lastClaimedRole = 'cop';
  } else if (action === 'claim_honest') {
    human.lastClaimedRole = 'city_guy';
  }

  if (action === 'claim_clear' && targetId !== null) {
    for (const s of seats) {
      if (s.alive && !s.isHuman) {
        s.suspicion[targetId] = Math.max(0, (s.suspicion[targetId] || 15) - 16);
      }
    }
  }

  if (action === 'defend') {
    for (const s of seats) {
      if (s.alive && !s.isHuman) {
        s.suspicion[human.id] = Math.max(0, (s.suspicion[human.id] || 15) - 10);
      }
    }
  }

  return {
    ...state,
    seats,
    logs: [
      ...state.logs,
      {
        id: makeId(),
        round: state.round,
        phase: 'DAY_TALK',
        kind: 'dialogue',
        speakerId: human.id,
        speakerName: human.name,
        text,
      },
    ],
    playerSpokeToday: true,
    currentAccusedId: accusedId,
  };
}

export function castVote(state: GameState, humanVote: number | 'ABSTAIN'): GameState {
  const seats = state.seats.map((s) => ({ ...s, suspicion: { ...s.suspicion } }));
  const logs = [...state.logs];
  const alive = seats.filter((s) => s.alive);
  const displayPool = seats.filter((s) => s.alive || !s.deathRevealed);
  const tally: Record<number, number> = {};

  for (const voter of alive) {
    let pick: number | 'ABSTAIN' = 'ABSTAIN';
    if (voter.isHuman) {
      pick = humanVote;
    } else {
      const candidates = alive.filter((s) => s.id !== voter.id);
      if (candidates.length > 0) {
        if (voter.difficulty === 'easy') {
          pick = Math.random() < 0.25 ? 'ABSTAIN' : candidates[Math.floor(Math.random() * candidates.length)].id;
        } else {
          const nonPartners = candidates.filter((s) => !knowsPartner(voter, s));
          const pool = nonPartners.length > 0 ? nonPartners : candidates;
          const sorted = [...pool].sort((a, b) => {
            const scoreA = (voter.suspicion[a.id] || 10) + (state.currentAccusedId === a.id ? 16 : 0);
            const scoreB = (voter.suspicion[b.id] || 10) + (state.currentAccusedId === b.id ? 16 : 0);
            return scoreB - scoreA;
          });
          const top = sorted[0];
          const topScore = (voter.suspicion[top.id] || 10) + (state.currentAccusedId === top.id ? 16 : 0);
          if (voter.role === 'jester') {
            pick = Math.random() < 0.45 ? 'ABSTAIN' : top.id;
          } else {
            pick = topScore < 18 && Math.random() < 0.35 ? 'ABSTAIN' : top.id;
          }
        }
      }
    }

    voter.votedFor = pick;
    if (pick !== 'ABSTAIN') {
      tally[pick] = (tally[pick] || 0) + 1;
    }
  }

  const voteSummary = displayPool.map((s) => {
    if (!s.alive || s.votedFor === 'ABSTAIN' || s.votedFor === null) return `${s.name} abstained`;
    const targetName = seats.find((x) => x.id === s.votedFor)?.name ?? 'Unknown';
    return `${s.name} → ${targetName}`;
  });

  logs.push({
    id: makeId(),
    round: state.round,
    phase: 'DAY_VOTE',
    kind: 'vote',
    text: `Vote Ledger: ${voteSummary.join(' · ')}.`,
  });

  let maxVotes = 0;
  let leaders: number[] = [];
  for (const [idStr, count] of Object.entries(tally)) {
    const id = Number(idStr);
    if (count > maxVotes) {
      maxVotes = count;
      leaders = [id];
    } else if (count === maxVotes) {
      leaders.push(id);
    }
  }

  if (maxVotes === 0 || leaders.length !== 1) {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'DAY_VOTE',
      kind: 'verdict',
      text:
        leaders.length > 1
          ? 'The table deadlocked in a tie vote. Nobody was kicked off today.'
          : 'Not enough votes were cast. Nobody was kicked off today.',
    });
    const nextRound = state.round + 1;
    const botNightActions = computeBotNightActions(seats, nextRound);
    const humanSeat = seats[state.humanSeatId];
    return {
      ...state,
      phase: 'NIGHT',
      round: nextRound,
      seats,
      logs,
      lastLynchedSeatId: null,
      gamblerNightState: undefined,
      pendingNightSoak: undefined,
      pendingNightClean: undefined,
      nightSelection: createDefaultNightAction(humanSeat, seats),
      botNightActions,
      nightWhispers: initialNightWhispers(seats, state.humanSeatId, botNightActions, nextRound),
    };
  }

  const lynched = seats.find((s) => s.id === leaders[0])!;
  const wasAlive = lynched.alive;
  lynched.alive = false;
  if (wasAlive) lynched.deathCause = 'voted_out';
  lynched.deathHiddenForDay = false;
  lynched.deathRevealed = true;

  if (wasAlive) {
    for (const s of seats) {
      if (s.alive && s.role === 'reviver') {
        s.coins += 1;
        if (s.isHuman) {
          logs.push({
            id: makeId(),
            round: state.round,
            phase: 'DAY_VOTE',
            kind: 'private',
            text: `Coin Ledger: +1 coin earned from ${lynched.name}'s elimination (Total: ${s.coins}).`,
          });
        }
      }
    }
  }

  logs.push({
    id: makeId(),
    round: state.round,
    phase: 'DAY_VOTE',
    kind: 'verdict',
    text: wasAlive
      ? `The table voted to kick ${lynched.name} off (${maxVotes} votes). Role revealed: ${ROLES[lynched.role].name}.`
      : `The table tried to kick ${lynched.name}, only to find they were already dead! Role revealed: ${ROLES[lynched.role].name}.`,
  });

  if (!lynched.isHuman && wasAlive) {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'DAY_VOTE',
      kind: 'dialogue',
      speakerId: lynched.id,
      speakerName: `${lynched.name} (Last Words)`,
      text: formatDialogue('last_words'),
    });
  }

  if (lynched.role === 'jester') {
    const reason = `${lynched.name} was the Jester and tricked the table into kicking them off!`;
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'GAME_OVER',
      kind: 'verdict',
      text: reason,
    });
    return {
      ...state,
      phase: 'GAME_OVER',
      seats,
      logs,
      lastLynchedSeatId: lynched.id,
      winner: 'JESTER',
      winReason: reason,
    };
  }

  const winCheck = checkWinner(seats);
  if (winCheck.winner) {
    logs.push({
      id: makeId(),
      round: state.round,
      phase: 'GAME_OVER',
      kind: 'verdict',
      text: winCheck.reason,
    });
    return {
      ...state,
      phase: 'GAME_OVER',
      seats,
      logs,
      lastLynchedSeatId: lynched.id,
      winner: winCheck.winner,
      winReason: winCheck.reason,
    };
  }

  const nextRound = state.round + 1;
  const botNightActions = computeBotNightActions(seats, nextRound);
  const humanSeat = seats[state.humanSeatId];
  return {
    ...state,
    phase: 'NIGHT',
    round: nextRound,
    seats,
    logs,
    lastLynchedSeatId: lynched.id,
    gamblerNightState: undefined,
    pendingNightSoak: undefined,
    pendingNightClean: undefined,
    nightSelection: createDefaultNightAction(humanSeat, seats),
    botNightActions,
    nightWhispers: initialNightWhispers(seats, state.humanSeatId, botNightActions, nextRound),
  };
}

export function computeSeatAnim(
  state: GameState,
  seat: Seat,
  opts: {
    speakingSpeaker: string | null;
    voteTargetId: number | null;
    dialogueTargetId: number | null;
  },
): SeatAnimInfo {
  const human = state.seats[state.humanSeatId];
  const sameTeamSprayVision =
    human.isHuman &&
    human.alive &&
    (isFireClan(human.role) ||
      state.gamblerNightState?.rolledRole === 'burner' ||
      state.gamblerNightState?.rolledRole === 'soaker');
  const isSprayedVisual =
    seat.doused &&
    (seat.isHuman || state.phase === 'GAME_OVER' || sameTeamSprayVision);

  if (!seat.alive) {
    if (!seat.deathRevealed && state.phase !== 'GAME_OVER') {
      if (isSyndicate(human)) {
        return {
          mode: 'dead_hidden_shroud',
          label: 'Hidden Body (1 Day)',
          targetSeatId: null,
          isDeadVisual: true,
          isSprayedVisual: false,
        };
      }
      return {
        mode: 'idle_day',
        label: 'Unresponsive...',
        targetSeatId: null,
        isDeadVisual: false,
        isSprayedVisual,
      };
    }

    if (seat.role === 'jester' && state.winner === 'JESTER' && state.lastLynchedSeatId === seat.id) {
      return {
        mode: 'dead_jester_win',
        label: 'Jester Victory!',
        targetSeatId: null,
        isDeadVisual: true,
        isSprayedVisual: false,
      };
    }
    if (seat.deathCause === 'burner_inferno') {
      return {
        mode: 'dead_burner_inferno',
        label: 'Burned to Ashes',
        targetSeatId: null,
        isDeadVisual: true,
        isSprayedVisual: false,
      };
    }
    if (seat.deathCause === 'murder_strike') {
      return {
        mode: 'dead_murder_strike',
        label: 'Struck Down',
        targetSeatId: null,
        isDeadVisual: true,
        isSprayedVisual: false,
      };
    }
    if (seat.deathCause === 'daredevil_roulette') {
      return {
        mode: 'dead_daredevil_roulette',
        label: 'Roulette Shot',
        targetSeatId: null,
        isDeadVisual: true,
        isSprayedVisual: false,
      };
    }
    if (seat.deathCause === 'voted_out') {
      return {
        mode: 'dead_voted_out',
        label: 'Voted Out',
        targetSeatId: null,
        isDeadVisual: true,
        isSprayedVisual: false,
      };
    }
    return {
      mode: 'dead_mafia_hit',
      label: 'Eliminated',
      targetSeatId: null,
      isDeadVisual: true,
      isSprayedVisual: false,
    };
  }

  if (state.phase === 'GAME_OVER') {
    const won =
      seat.role === 'reviver'
        ? seat.alliedWithMafia
          ? state.winner === 'MAFIA'
          : seat.alive
        : state.winner === ROLES[seat.role].faction;
    return {
      mode: won ? 'victory_celebrate' : 'defeat_slump',
      label: won ? 'Winner' : 'Outplayed',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual: false,
    };
  }

  if (state.phase === 'DAWN') {
    if (seat.revivedTonight) {
      return {
        mode: 'revived_rise',
        label: 'Revived!',
        targetSeatId: null,
        isDeadVisual: false,
        isSprayedVisual: false,
      };
    }
    if (seat.savedTonight) {
      return {
        mode: 'saved_relieved',
        label: 'Saved by Doc',
        targetSeatId: null,
        isDeadVisual: false,
        isSprayedVisual,
      };
    }
    if (seat.roleblockedTonight && (seat.isHuman || isSyndicate(human))) {
      return {
        mode: 'roleblocked_dizzy',
        label: 'Blocked Overnight',
        targetSeatId: null,
        isDeadVisual: false,
        isSprayedVisual,
      };
    }
  }

  const isAccusedSeat =
    (state.phase === 'DAY_TALK' || state.phase === 'DAY_VOTE') &&
    state.currentAccusedId === seat.id;

  if (
    state.phase === 'DAY_TALK' &&
    opts.speakingSpeaker &&
    opts.speakingSpeaker.includes(seat.name)
  ) {
    return {
      mode: 'speaking',
      label: isAccusedSeat ? 'Speaking · Accused' : 'Speaking',
      targetSeatId: state.currentAccusedId,
      isDeadVisual: false,
      isSprayedVisual,
    };
  }

  if (state.phase === 'DAY_VOTE' && opts.voteTargetId === seat.id) {
    return {
      mode: 'vote_target',
      label: isAccusedSeat ? 'Accused · Your Vote' : 'Your Vote',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual,
    };
  }

  if (isAccusedSeat) {
    return {
      mode: 'accused',
      label: 'Accused',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual,
    };
  }

  if (state.phase === 'DAY_TALK' && opts.dialogueTargetId === seat.id && !state.playerSpokeToday) {
    return {
      mode: 'idle_day',
      label: 'Target',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual,
    };
  }

  if (state.phase === 'NIGHT') {
    const canSeeMove =
      seat.isHuman ||
      (human.role !== 'gambler' && knowsPartner(human, seat));
    if (canSeeMove) {
      const act = seat.isHuman ? state.nightSelection : state.botNightActions[seat.id];
      const tempRole = seat.isHuman
        ? state.gamblerNightState?.rolledRole ?? null
        : act?.gamblerRolledRole ?? null;
      const effRole = tempRole ?? seat.role;

      if (
        seat.isHuman &&
        !state.nightSelection.skip &&
        ((effRole === 'burner' && state.nightSelection.burnerMove === 'ignite') ||
          effRole === 'fire_goose' ||
          state.nightSelection.targetId !== null)
      ) {
        return {
          mode: 'aiming_target',
          label:
            effRole === 'burner' && state.nightSelection.burnerMove === 'ignite'
              ? 'Striking Match'
              : effRole === 'fire_goose'
                ? 'Spinning Nozzle'
                : effRole === 'soaker' && state.nightSelection.soakerMove === 'wipe'
                  ? 'Wiping Gas'
                  : effRole === 'cleaner' &&
                      !tempRole &&
                      isCleanerActingAsLastMafia(seat, state.seats)
                    ? 'Last Mafia Hit'
                    : ROLES[effRole].nightActionLabel || 'Acting',
          targetSeatId: state.nightSelection.targetId,
          isDeadVisual: false,
          isSprayedVisual,
          tempRoleForProp: tempRole,
        };
      }
      if (
        !seat.isHuman &&
        act &&
        !act.skip &&
        ROLES[effRole].nightActionLabel &&
        (act.targetId !== null || act.burnerMove === 'ignite' || effRole === 'fire_goose')
      ) {
        return {
          mode: 'aiming_target',
          label:
            effRole === 'burner' && act.burnerMove === 'ignite'
              ? 'Striking Match'
              : effRole === 'fire_goose'
                ? 'Spinning Nozzle'
                : effRole === 'cleaner' &&
                    !tempRole &&
                    isCleanerActingAsLastMafia(seat, state.seats)
                  ? 'Last Mafia Hit'
                  : ROLES[effRole].nightActionLabel || 'Acting',
          targetSeatId: act.targetId,
          isDeadVisual: false,
          isSprayedVisual,
          tempRoleForProp: tempRole,
        };
      }
    }
    if (isSprayedVisual) {
      return {
        mode: 'doused_nervous',
        label: 'Sprayed with Gas',
        targetSeatId: null,
        isDeadVisual: false,
        isSprayedVisual: true,
      };
    }
    return {
      mode: 'idle_night',
      label: 'In Shadow',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual: false,
      tempRoleForProp: seat.isHuman ? state.gamblerNightState?.rolledRole ?? null : null,
    };
  }

  if (isSprayedVisual) {
    return {
      mode: 'doused_nervous',
      label: 'Sprayed with Gas',
      targetSeatId: null,
      isDeadVisual: false,
      isSprayedVisual: true,
    };
  }

  return {
    mode: 'idle_day',
    label: 'At the Table',
    targetSeatId: null,
    isDeadVisual: false,
    isSprayedVisual: false,
  };
}
