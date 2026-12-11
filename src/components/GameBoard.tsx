import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Ban,
  Check,
  Coins,
  Crosshair,
  Dices,
  Droplets,
  FastForward,
  Flame,
  Gavel,
  Handshake,
  MessageSquareText,
  Pause,
  RotateCcw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Swords,
  ThumbsUp,
  Trophy,
  UserCheck,
  VolumeX,
} from 'lucide-react';
import { noirAudio } from '../audio/noirAudio';
import { PLAYER_DIALOGUES, ROLES } from '../data/roles';
import {
  computeSeatAnim,
  isCleanerActingAsLastMafia,
  isFireClan,
  isSyndicate,
  knowsPartner,
} from '../engine/gameLogic';
import type {
  GameState,
  PlayerDialogueAction,
  RenderSeatInfo,
  Seat,
} from '../types/game';
import { RoleIcon } from './RoleIcon';
import { Table3D } from './Table3D';
import { Tooltip } from './Tooltip';

interface GameBoardProps {
  game: GameState;
  speakingSpeaker: string | null;
  tableResetSignal?: number;
  onSelectNightTarget: (seatId: number | null) => void;
  onSelectBurnerMove: (move: 'spray' | 'ignite') => void;
  onSelectSoakerMove: (move: 'wipe' | 'spray') => void;
  onGamblerRoll: () => void;
  onBuildMafiaAlliance: () => void;
  onSkipNight: () => void;
  onConfirmNight: () => void;
  onBeginDayTalk: () => void;
  onPlayerDialogue: (action: PlayerDialogueAction, targetId: number | null, text: string) => void;
  onSkipBotWait: () => void;
  onProceedToVote: () => void;
  onCastVote: (vote: number | 'ABSTAIN') => void;
  onPlayAgainSameSetup: () => void;
  onBackToSetup: () => void;
}

interface SpeechPopup {
  id: string;
  speakerId?: number;
  speakerName?: string;
  text: string;
  isLastWords?: boolean;
  isNightWhisper?: boolean;
}

function renderDialogueIcon(action: PlayerDialogueAction): React.ReactNode {
  switch (action) {
    case 'accuse':
      return <Crosshair className="w-4 h-4 text-[#C94A4A]" />;
    case 'press':
      return <Search className="w-4 h-4 text-[#D99B38]" />;
    case 'claim_guilty':
      return <ShieldAlert className="w-4 h-4 text-[#6BA3BE]" />;
    case 'claim_clear':
      return <ShieldCheck className="w-4 h-4 text-[#5B9A72]" />;
    case 'backup':
      return <ThumbsUp className="w-4 h-4 text-[#D99B38]" />;
    case 'claim_honest':
      return <UserCheck className="w-4 h-4 text-[#5B9A72]" />;
    case 'defend':
      return <Shield className="w-4 h-4 text-[#EFE6D5]" />;
    case 'silent':
      return <VolumeX className="w-4 h-4 text-[#A89B87]" />;
  }
}

export const GameBoard: React.FC<GameBoardProps> = ({
  game,
  speakingSpeaker,
  tableResetSignal,
  onSelectNightTarget,
  onSelectBurnerMove,
  onSelectSoakerMove,
  onGamblerRoll,
  onBuildMafiaAlliance,
  onSkipNight,
  onConfirmNight,
  onBeginDayTalk,
  onPlayerDialogue,
  onSkipBotWait,
  onProceedToVote,
  onCastVote,
  onPlayAgainSameSetup,
  onBackToSetup,
}) => {
  const human = game.seats[game.humanSeatId];
  const humanRoleDef = ROLES[human.role];
  const humanInSyndicate = isSyndicate(human);
  const humanInFireClan = isFireClan(human.role);

  const isPubliclyDead = (s: Seat) =>
    !s.alive && (s.deathRevealed || game.phase === 'GAME_OVER' || humanInSyndicate);

  const aliveSeats = game.seats.filter((s) => s.alive);
  const discussionTargets = game.seats.filter((s) => !isPubliclyDead(s) && !s.isHuman);
  const partners = aliveSeats.filter((s) => !s.isHuman && knowsPartner(human, s));
  const accusedSeat =
    (game.phase === 'DAY_TALK' || game.phase === 'DAY_VOTE') && game.currentAccusedId !== null
      ? game.seats.find((s) => s.id === game.currentAccusedId && s.alive) ?? null
      : null;
  const sprayedCount = aliveSeats.filter((s) => s.doused).length;
  const unsprayedAliveCount = aliveSeats.filter((s) => !s.doused).length;

  const hasSyndicateAlive = game.seats.some(
    (s) => s.alive && (s.role === 'mafia' || s.role === 'cleaner' || s.role === 'daredevil'),
  );
  const hasUnalliedReviver = game.seats.some(
    (s) => s.alive && s.role === 'reviver' && !s.alliedWithMafia,
  );
  const canBuildAlliance =
    game.phase === 'NIGHT' &&
    !game.pendingNightClean &&
    !game.pendingNightSoak &&
    human.alive &&
    hasSyndicateAlive &&
    hasUnalliedReviver &&
    ((human.role === 'reviver' && !human.alliedWithMafia) ||
      human.role === 'mafia' ||
      human.role === 'cleaner' ||
      human.role === 'daredevil');

  const [dialogueTargetId, setDialogueTargetId] = useState<number>(discussionTargets[0]?.id ?? 1);
  const [voteTargetId, setVoteTargetId] = useState<number | null>(null);
  const [activeSpeech, setActiveSpeech] = useState<SpeechPopup | null>(null);

  const lastLogIdRef = useRef<string | null>(null);
  const lastWhisperIdRef = useRef<string | null>(null);
  const prevPhaseRef = useRef(game.phase);
  const prevRoundRef = useRef(game.round);

  useEffect(() => {
    setVoteTargetId(null);
  }, [game.phase, game.round]);

  useEffect(() => {
    if (!discussionTargets.some((s) => s.id === dialogueTargetId) && discussionTargets.length > 0) {
      setDialogueTargetId(discussionTargets[0].id);
    }
  }, [discussionTargets, dialogueTargetId]);

  useEffect(() => {
    if (
      game.round < prevRoundRef.current ||
      (game.round === 1 && game.phase === 'NIGHT' && game.logs.length <= 2 && prevPhaseRef.current !== 'NIGHT')
    ) {
      lastLogIdRef.current = null;
      lastWhisperIdRef.current = null;
      setActiveSpeech(null);
    }
    const phaseChanged = prevPhaseRef.current !== game.phase;
    prevPhaseRef.current = game.phase;
    prevRoundRef.current = game.round;

    let latestDialogue = null;
    for (let i = game.logs.length - 1; i >= 0; i--) {
      if (game.logs[i].kind === 'dialogue') {
        latestDialogue = game.logs[i];
        break;
      }
    }
    if (latestDialogue && latestDialogue.id !== lastLogIdRef.current) {
      lastLogIdRef.current = latestDialogue.id;
      const rawName = latestDialogue.speakerName || 'Speaker';
      setActiveSpeech({
        id: latestDialogue.id,
        speakerId: latestDialogue.speakerId,
        speakerName: rawName.replace(/\s*\(Last Words\)$/, ''),
        text: latestDialogue.text,
        isLastWords: rawName.includes('(Last Words)'),
      });
      return;
    }
    const latestWhisper =
      game.nightWhispers.length > 0 ? game.nightWhispers[game.nightWhispers.length - 1] : null;
    if (game.phase === 'NIGHT' && latestWhisper && latestWhisper.id !== lastWhisperIdRef.current) {
      lastWhisperIdRef.current = latestWhisper.id;
      setActiveSpeech({
        id: latestWhisper.id,
        speakerId: latestWhisper.speakerId,
        speakerName: latestWhisper.speakerName,
        text: latestWhisper.text,
        isNightWhisper: true,
      });
      return;
    }
    if (phaseChanged && (game.phase === 'DAWN' || game.phase === 'DAY_VOTE' || game.phase === 'DAY_TALK')) {
      setActiveSpeech(null);
    }
  }, [game.logs, game.nightWhispers, game.phase, game.round]);

  // Effective role for Night Action targeting (supports Gambler's blind rolled role + Soaker/Cleaner pauses + Cleaner Last Mafia)
  const isGamblerAwaitingRoll =
    human.role === 'gambler' &&
    !game.gamblerNightState &&
    !game.pendingNightSoak &&
    !game.pendingNightClean;
  const gamblerRolledRole = game.gamblerNightState?.rolledRole ?? null;
  const effectiveNightRole = game.pendingNightClean?.gamblerUsedCleaner
    ? 'cleaner'
    : game.pendingNightSoak?.gamblerUsedSoaker
      ? 'soaker'
      : gamblerRolledRole ?? human.role;
  const isBlindRole = human.role === 'gambler';
  const humanCleanerIsLastMafia =
    effectiveNightRole === 'cleaner' &&
    human.role === 'cleaner' &&
    !game.pendingNightClean &&
    isCleanerActingAsLastMafia(human, game.seats);

  const validNightTargets = useMemo(() => {
    if (!human.alive) return [];
    if (isGamblerAwaitingRoll) return [];
    if (
      human.role === 'gambler' &&
      game.gamblerNightState &&
      !game.gamblerNightState.hasValidMove &&
      !game.pendingNightSoak &&
      !game.pendingNightClean
    ) {
      return [];
    }

    return game.seats.filter((s) => {
      if (effectiveNightRole === 'doc') return s.alive;
      if (effectiveNightRole === 'mafia' || effectiveNightRole === 'daredevil') {
        return isBlindRole ? s.alive && !s.isHuman : s.alive && !isSyndicate(s);
      }
      if (effectiveNightRole === 'burner') {
        if (game.nightSelection.burnerMove === 'ignite') return false;
        return isBlindRole
          ? s.alive && !s.isHuman && !s.doused
          : s.alive && !isFireClan(s.role) && !s.doused;
      }
      if (effectiveNightRole === 'fire_goose') {
        return false;
      }
      if (effectiveNightRole === 'soaker') {
        if (!game.pendingNightSoak) return false;
        if (game.nightSelection.soakerMove === 'wipe') {
          return s.alive && s.doused;
        }
        if (human.storedGas <= 0) return false;
        return isBlindRole
          ? s.alive && !s.isHuman && !s.doused
          : s.alive && !isFireClan(s.role) && !s.doused;
      }
      if (effectiveNightRole === 'cleaner') {
        if (humanCleanerIsLastMafia) {
          return s.alive && !isSyndicate(s);
        }
        return game.pendingNightClean ? !s.alive && !s.deathRevealed : false;
      }
      if (effectiveNightRole === 'reviver') {
        if (human.coins < 3) return false;
        return !s.alive && (s.deathRevealed || (!isBlindRole && humanInSyndicate));
      }
      if (!ROLES[effectiveNightRole].nightActionLabel) return false;
      return s.alive && !s.isHuman;
    });
  }, [
    human.alive,
    human.role,
    human.coins,
    human.storedGas,
    isGamblerAwaitingRoll,
    game.gamblerNightState,
    game.pendingNightSoak,
    game.pendingNightClean,
    game.seats,
    game.nightSelection.burnerMove,
    game.nightSelection.soakerMove,
    effectiveNightRole,
    isBlindRole,
    humanInSyndicate,
    humanCleanerIsLastMafia,
  ]);

  const selectedIds = [
    game.nightSelection.targetId,
    game.nightSelection.secondaryTargetId,
  ].filter((id): id is number => id !== null);

  const canConfirmNight = (() => {
    if (!human.alive) return true;
    if (isGamblerAwaitingRoll) return false;
    if (
      human.role === 'gambler' &&
      game.gamblerNightState &&
      !game.gamblerNightState.hasValidMove &&
      !game.pendingNightSoak &&
      !game.pendingNightClean
    ) {
      return true;
    }
    if (!ROLES[effectiveNightRole].nightActionLabel) return true;
    if (effectiveNightRole === 'cleaner') {
      if (humanCleanerIsLastMafia) return selectedIds.length > 0;
      return !game.pendingNightClean || validNightTargets.length === 0 || selectedIds.length > 0;
    }
    if (effectiveNightRole === 'fire_goose') {
      return unsprayedAliveCount > 0;
    }
    if (effectiveNightRole === 'burner') {
      return (game.nightSelection.burnerMove === 'ignite' && sprayedCount > 0) || selectedIds.length > 0;
    }
    if (effectiveNightRole === 'soaker') {
      return !game.pendingNightSoak || validNightTargets.length === 0 || selectedIds.length > 0;
    }
    return selectedIds.length > 0;
  })();

  const humanWon =
    game.winner === 'JESTER'
      ? human.role === 'jester' && !human.alive && game.lastLynchedSeatId === human.id
      : human.role === 'reviver'
        ? human.alliedWithMafia
          ? game.winner === 'MAFIA'
          : human.alive
        : game.winner === humanRoleDef.faction;

  const phaseLabels: Record<GameState['phase'], string> = {
    NIGHT: 'Night',
    DAWN: 'Dawn',
    DAY_TALK: 'Discussion',
    DAY_VOTE: 'Trial Vote',
    GAME_OVER: 'Case Closed',
  };

  const handleSeatClick = (seat: Seat) => {
    const deadVisible = isPubliclyDead(seat);
    if (game.phase === 'NIGHT') {
      if (
        human.alive &&
        ROLES[effectiveNightRole].nightActionLabel &&
        validNightTargets.some((t) => t.id === seat.id)
      ) {
        noirAudio.playClick();
        if (effectiveNightRole === 'burner') {
          onSelectBurnerMove('spray');
        }
        onSelectNightTarget(seat.id);
        return;
      }
      return;
    }
    if (!deadVisible) {
      if (game.phase === 'DAY_TALK' && !seat.isHuman) {
        noirAudio.playClick();
        setDialogueTargetId(seat.id);
        return;
      }
      if (game.phase === 'DAY_VOTE' && human.alive && !seat.isHuman) {
        noirAudio.playClick();
        setVoteTargetId((prev) => (prev === seat.id ? null : seat.id));
      }
    }
  };

  const renderSeatsInfo: RenderSeatInfo[] = useMemo(() => {
    const partnerTargetedBy: Record<number, string[]> = {};
    if (game.phase === 'NIGHT' && human.alive && human.role !== 'gambler') {
      for (const mate of partners) {
        const act = game.botNightActions[mate.id];
        if (!act || act.skip) continue;
        if (act.targetId !== null) {
          partnerTargetedBy[act.targetId] = partnerTargetedBy[act.targetId] || [];
          partnerTargetedBy[act.targetId].push(mate.name);
        }
        if (act.secondaryTargetId !== null) {
          partnerTargetedBy[act.secondaryTargetId] = partnerTargetedBy[act.secondaryTargetId] || [];
          partnerTargetedBy[act.secondaryTargetId].push(mate.name);
        }
      }
    }

    const copChecks: Record<number, boolean> = {};
    if (human.role === 'cop' || gamblerRolledRole === 'cop') {
      for (const entry of human.copHistory) {
        copChecks[entry.targetId] = entry.suspicious;
      }
    }

    const latestStatements: Record<number, string> = {};
    const deathRounds: Record<number, number> = {};
    for (const entry of game.logs) {
      if (entry.kind === 'dialogue' && typeof entry.speakerId === 'number') {
        latestStatements[entry.speakerId] = entry.text;
      }
      if ((entry.kind === 'death' || entry.kind === 'verdict') && entry.round) {
        for (const s of game.seats) {
          if (!s.alive && entry.text.includes(s.name)) {
            deathRounds[s.id] = entry.round;
          }
        }
      }
    }

    return game.seats.map((seat) => {
      const deadRevealed =
        !seat.alive && (seat.deathRevealed || game.phase === 'GAME_OVER' || humanInSyndicate);
      const hiddenForSyn =
        !seat.alive && !seat.deathRevealed && humanInSyndicate && game.phase !== 'GAME_OVER';
      const isPartner = !seat.isHuman && knowsPartner(human, seat);
      const revealRole = deadRevealed || game.phase === 'GAME_OVER' || seat.isHuman || isPartner;
      const isNightSel = game.phase === 'NIGHT' && selectedIds.includes(seat.id);
      const isTalkSel =
        game.phase === 'DAY_TALK' && dialogueTargetId === seat.id && !seat.isHuman;
      const isVoteSel = game.phase === 'DAY_VOTE' && voteTargetId === seat.id && !seat.isHuman;
      const canNightClick =
        game.phase === 'NIGHT' &&
        human.alive &&
        !!ROLES[effectiveNightRole].nightActionLabel &&
        validNightTargets.some((t) => t.id === seat.id);
      const canDayClick =
        (game.phase === 'DAY_TALK' || (game.phase === 'DAY_VOTE' && human.alive)) &&
        !seat.isHuman &&
        !deadRevealed;

      return {
        seat,
        anim: computeSeatAnim(game, seat, {
          speakingSpeaker,
          voteTargetId,
          dialogueTargetId,
        }),
        revealRole,
        isPartner,
        isSelected: isNightSel || isTalkSel || isVoteSel,
        isAccused: accusedSeat?.id === seat.id,
        canClick: canNightClick || canDayClick,
        isHiddenDeadForSyndicate: hiddenForSyn,
        copSuspicious: typeof copChecks[seat.id] === 'boolean' ? copChecks[seat.id] : null,
        partnerTargetsMe: partnerTargetedBy[seat.id] || [],
        deathRound: seat.alive ? null : deathRounds[seat.id] ?? null,
        lastStatement: latestStatements[seat.id] ?? null,
      };
    });
  }, [
    game,
    human,
    humanInSyndicate,
    partners,
    selectedIds,
    dialogueTargetId,
    voteTargetId,
    validNightTargets,
    speakingSpeaker,
    effectiveNightRole,
    gamblerRolledRole,
    accusedSeat,
  ]);

  const botSpeechWaiting =
    game.phase === 'DAY_TALK' &&
    game.daySpeechCount < game.maxDaySpeeches &&
    game.seats.some((s) => s.alive && !s.isHuman && !s.hasSpokenToday);

  const renderCenterOverlay = (): React.ReactNode => {
    if (game.phase === 'NIGHT') {
      if (!human.alive) {
        return (
          <div className="text-center space-y-2">
            <div className="text-xs text-[#A89B87]">Eliminated · Advance to dawn</div>
            <Tooltip title="Advance Night" description="Resolve night actions and wake up at dawn.">
              <button
                type="button"
                aria-label="Advance Night"
                onClick={() => {
                  noirAudio.playDawnBell();
                  onConfirmNight();
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
              >
                <Sun className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        );
      }

      // Gambler Step 1: Skip or Gamble
      if (isGamblerAwaitingRoll) {
        return (
          <div className="text-center space-y-2">
            <div className="text-xs font-semibold text-[#EFE6D5] flex items-center justify-center gap-1.5">
              <RoleIcon role="gambler" className="w-3.5 h-3.5" style={{ color: humanRoleDef.accentHex }} />
              <span>Gambler · Night {game.round}</span>
            </div>
            <p className="text-[11px] text-[#A89B87] leading-snug">
              Gamble to draw a random role tonight (you must use its power if possible), or skip safely.
            </p>
            <div className="flex items-center justify-center gap-2">
              <Tooltip
                title="Hold / Skip Tonight"
                description="Stay Citizen and pass on gambling tonight."
              >
                <button
                  type="button"
                  aria-label="Hold / Skip Tonight"
                  onClick={() => {
                    noirAudio.playDawnBell();
                    onSkipNight();
                  }}
                  className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </Tooltip>
              <Tooltip
                title="Gamble Random Role"
                description="Draw a random role for tonight. Teammates remain hidden and you stay on Town's side."
              >
                <button
                  type="button"
                  aria-label="Gamble Random Role"
                  onClick={() => {
                    noirAudio.playClick();
                    onGamblerRoll();
                  }}
                  className="w-10 h-9 rounded-xl bg-[#E5B94C] hover:bg-[#F0C65E] text-[#12100E] inline-flex items-center justify-center shadow"
                >
                  <Dices className="w-4 h-4" />
                </button>
              </Tooltip>
            </div>
          </div>
        );
      }

      // Gambler Step 2 with no valid move possible
      if (
        human.role === 'gambler' &&
        game.gamblerNightState &&
        !game.gamblerNightState.hasValidMove &&
        !game.pendingNightSoak &&
        !game.pendingNightClean
      ) {
        const rolledDef = ROLES[game.gamblerNightState.rolledRole];
        return (
          <div className="text-center space-y-2">
            <div className="text-xs font-semibold text-[#EFE6D5] flex items-center justify-center gap-1.5">
              <RoleIcon
                role={rolledDef.id}
                className="w-3.5 h-3.5"
                style={{ color: rolledDef.accentHex }}
              />
              <span>Drew: {rolledDef.name}</span>
            </div>
            <p className="text-[11px] text-[#A89B87] leading-snug">
              {game.gamblerNightState.reason || 'No valid night ability is available tonight.'}
            </p>
            <Tooltip title="Proceed to Dawn" description="Resolve the rest of the night and wake up at dawn.">
              <button
                type="button"
                aria-label="Proceed to Dawn"
                onClick={() => {
                  noirAudio.playDawnBell();
                  onConfirmNight();
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
              >
                <Sun className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        );
      }

      // Passive role (City Guy / Jester)
      const effDef = ROLES[effectiveNightRole];
      if (!effDef.nightActionLabel) {
        return (
          <div className="text-center space-y-2">
            <div className="text-xs font-semibold text-[#EFE6D5] flex items-center justify-center gap-1.5">
              <RoleIcon role={human.role} className="w-3.5 h-3.5" style={{ color: humanRoleDef.accentHex }} />
              <span>Night {game.round}</span>
            </div>
            <div className="text-[11px] text-[#A89B87]">No night ability</div>
            <Tooltip title="Wait Until Dawn" description="Sleep through the night and move to sunrise.">
              <button
                type="button"
                aria-label="Wait Until Dawn"
                onClick={() => {
                  noirAudio.playDawnBell();
                  onConfirmNight();
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
              >
                <Sun className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        );
      }

      const selectedLabels = selectedIds
        .map((id) => {
          const s = game.seats[id];
          return s ? (s.isHuman ? 'Self' : s.name) : '';
        })
        .filter(Boolean);

      const isPreClean = effectiveNightRole === 'cleaner' && !game.pendingNightClean && !humanCleanerIsLastMafia;
      const isPostClean = effectiveNightRole === 'cleaner' && !!game.pendingNightClean;
      const isPreSoak = effectiveNightRole === 'soaker' && !game.pendingNightSoak;
      const isPostSoak = effectiveNightRole === 'soaker' && !!game.pendingNightSoak;
      const hiddenCount = game.seats.filter((s) => !s.alive && !s.deathRevealed).length;
      const mustActAsGambler =
        human.role === 'gambler' &&
        (!!game.gamblerNightState || !!game.pendingNightSoak?.gamblerUsedSoaker || !!game.pendingNightClean?.gamblerUsedCleaner);

      return (
        <div className="text-center space-y-2">
          <div>
            <div className="text-xs font-semibold text-[#EFE6D5] flex items-center justify-center gap-1.5">
              <RoleIcon role={effectiveNightRole} className="w-3.5 h-3.5" style={{ color: effDef.accentHex }} />
              <span>
                {isPostClean
                  ? 'Cleaner: Hide 1 Body'
                  : isPreSoak
                    ? 'Soaker: Wait for Fire Clan'
                    : isPostSoak
                      ? 'Soaker: Wipe or Spray'
                      : humanCleanerIsLastMafia
                        ? 'Last Mafia: Syndicate Hit'
                        : mustActAsGambler
                          ? `Rolled ${effDef.name}`
                          : effDef.nightActionLabel}
              </span>
              {effectiveNightRole === 'hacker' && (
                <span className="text-[10px] font-mono text-[#5EA89C]">
                  ({selectedIds.length}/2)
                </span>
              )}
              {effectiveNightRole === 'reviver' && (
                <span className="text-[10px] font-mono text-[#C9A24D]">
                  ({human.coins}/3)
                </span>
              )}
              {effectiveNightRole === 'soaker' && (
                <span className="text-[10px] font-mono text-[#4CA6A8]">
                  ({human.storedGas} gas)
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#A89B87] mt-0.5 line-clamp-2">
              {effectiveNightRole === 'burner' && game.nightSelection.burnerMove === 'ignite'
                ? `Ready to ignite ${sprayedCount} sprayed`
                : effectiveNightRole === 'fire_goose'
                  ? unsprayedAliveCount > 0
                    ? `Gamble sprays 1 random non-sprayed alive seat (${unsprayedAliveCount} dry)—even you or Fire Clan!`
                    : 'Every living player is already sprayed.'
                  : isPreSoak
                    ? 'Burner & Fire Goose act first, then you wipe or spray gas.'
                    : effectiveNightRole === 'soaker' && game.nightSelection.soakerMove === 'wipe'
                      ? selectedLabels.length > 0
                        ? `Wiping gas off: ${selectedLabels[0]}`
                        : sprayedCount > 0
                          ? `Click any sprayed seat (${sprayedCount}) to wipe & store gas`
                          : 'Nobody is sprayed right now'
                      : effectiveNightRole === 'soaker' && game.nightSelection.soakerMove === 'spray'
                        ? selectedLabels.length > 0
                          ? `Spraying stored gas → ${selectedLabels[0]}`
                          : human.storedGas > 0
                            ? 'Click an un-sprayed seat to soak'
                            : 'Stored gas is empty (wipe first)'
                        : effectiveNightRole === 'reviver' && human.coins < 3
                          ? `Need ${3 - human.coins} more death(s) to revive`
                          : humanCleanerIsLastMafia
                            ? selectedLabels.length > 0
                              ? `Syndicate Hit → ${selectedLabels[0]}`
                              : 'Last Mafia alive—click a rival seat to eliminate'
                            : isPreClean
                              ? hiddenCount > 0
                                ? 'Killers & Fire Clan act first. Hidden body expires unless re-cleaned.'
                                : 'All strikes & fires resolve first, then you hide 1 dead body.'
                              : isPostClean && validNightTargets.length === 0
                                ? 'Nobody fell tonight—no dead body to hide.'
                                : selectedLabels.length > 0
                                  ? `Picked: ${selectedLabels.join(' & ')}`
                                  : effectiveNightRole === 'hacker'
                                    ? 'Click up to 2 seats'
                                    : effectiveNightRole === 'reviver'
                                      ? 'Click a dead seat (3 coins)'
                                      : isPostClean
                                        ? 'Click a dead body to hide for 1 day'
                                        : effectiveNightRole === 'daredevil'
                                          ? 'Pick target (keeps shooting until 1 dies: 8% self / 20% enemy)'
                                          : 'Click a player around the table'}
            </p>
          </div>

          {effectiveNightRole === 'burner' && (
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#161310] border border-[#D9A962]/25">
              <Tooltip
                title="Spray Gasoline"
                description="Coat 1 living player in gas. Stays sprayed until ignited or wiped."
              >
                <button
                  type="button"
                  aria-label="Spray Gas"
                  onClick={() => {
                    noirAudio.playClick();
                    onSelectBurnerMove('spray');
                  }}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                    game.nightSelection.burnerMove === 'spray'
                      ? 'bg-[#D99B38] text-[#12100E]'
                      : 'text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                </button>
              </Tooltip>
              <Tooltip
                title={`Ignite All Sprayed (${sprayedCount})`}
                description="Strike a match to burn every player currently marked as Sprayed."
              >
                <button
                  type="button"
                  aria-label="Ignite"
                  disabled={sprayedCount === 0}
                  onClick={() => {
                    noirAudio.playClick();
                    onSelectBurnerMove('ignite');
                    onSelectNightTarget(null);
                  }}
                  className={`relative w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-35 transition-colors ${
                    game.nightSelection.burnerMove === 'ignite'
                      ? 'bg-[#C94A4A] text-[#EFE6D5]'
                      : 'text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <Flame className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 text-[9px] font-mono font-bold px-1 rounded-full bg-[#12100E] border border-[#E07A38]/60 text-[#F7B277]">
                    {sprayedCount}
                  </span>
                </button>
              </Tooltip>
            </div>
          )}

          {isPostSoak && (
            <div className="inline-flex items-center gap-1.5 p-1 rounded-xl bg-[#161310] border border-[#D9A962]/25">
              <Tooltip
                title={`Wipe Gasoline (${sprayedCount} sprayed)`}
                description="Remove gasoline from any sprayed player (including self or Fire Clan) before ignition and store +1 gas."
              >
                <button
                  type="button"
                  aria-label="Wipe Gas"
                  onClick={() => {
                    noirAudio.playClick();
                    onSelectSoakerMove('wipe');
                    onSelectNightTarget(null);
                  }}
                  className={`relative w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                    game.nightSelection.soakerMove === 'wipe'
                      ? 'bg-[#4CA6A8] text-[#12100E]'
                      : 'text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <Droplets className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 text-[9px] font-mono font-bold px-1 rounded-full bg-[#12100E] border border-[#4CA6A8]/60 text-[#87D6D8]">
                    {sprayedCount}
                  </span>
                </button>
              </Tooltip>
              <Tooltip
                title={`Spray Stored Gas (${human.storedGas})`}
                description="Spend 1 stored gas to coat an un-sprayed seat."
              >
                <button
                  type="button"
                  aria-label="Spray Stored Gas"
                  disabled={human.storedGas <= 0}
                  onClick={() => {
                    noirAudio.playClick();
                    onSelectSoakerMove('spray');
                    onSelectNightTarget(null);
                  }}
                  className={`relative w-8 h-8 rounded-lg flex items-center justify-center disabled:opacity-35 transition-colors ${
                    game.nightSelection.soakerMove === 'spray'
                      ? 'bg-[#E07A38] text-[#12100E]'
                      : 'text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <Flame className="w-4 h-4" />
                  <span className="absolute -top-1 -right-1 text-[9px] font-mono font-bold px-1 rounded-full bg-[#12100E] border border-[#E07A38]/60 text-[#F7B277]">
                    {human.storedGas}
                  </span>
                </button>
              </Tooltip>
            </div>
          )}

          <div className="flex items-center justify-center gap-2">
            {canBuildAlliance && (
              <Tooltip
                title={human.role === 'reviver' ? 'Build Alliance with Mafia' : 'Build Alliance with Reviver'}
                description="Join forces secretly with Mafia so you see each other and share victory."
              >
                <button
                  type="button"
                  aria-label="Build Mafia Alliance"
                  onClick={() => {
                    noirAudio.playClick();
                    onBuildMafiaAlliance();
                  }}
                  className="w-9 h-9 rounded-xl border border-[#C9A24D]/55 bg-[#2A2216] hover:border-[#D99B38] text-[#E6C677] flex items-center justify-center"
                >
                  <Handshake className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            {!mustActAsGambler &&
              (!isPostClean || validNightTargets.length > 0) &&
              (!isPostSoak || validNightTargets.length > 0) && (
              <Tooltip title="Hold / Skip Tonight" description="Skip your night ability and stay hidden until dawn.">
                <button
                  type="button"
                  aria-label="Hold / Skip Tonight"
                  onClick={() => {
                    noirAudio.playDawnBell();
                    onSkipNight();
                  }}
                  className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] flex items-center justify-center"
                >
                  <Pause className="w-4 h-4" />
                </button>
              </Tooltip>
            )}

            <Tooltip
              title={
                isPreClean
                  ? 'Let Killers & Fire Clan Act'
                  : isPreSoak
                    ? 'Let Fire Clan Spray First'
                    : isPostClean && validNightTargets.length === 0
                      ? 'Proceed to Dawn'
                      : isPostSoak && validNightTargets.length === 0
                        ? 'Proceed to Dawn'
                        : effectiveNightRole === 'fire_goose'
                          ? 'Spin Fire Goose Gamble'
                          : 'Confirm Night Move'
              }
              description={
                isPreClean
                  ? 'Killers and Fire Clan act first, then you pick 1 dead body to hide.'
                  : isPreSoak
                    ? 'Burners and Fire Goose spray first, then you wipe or spray gas before ignition.'
                    : isPostClean && validNightTargets.length === 0
                      ? 'No dead bodies to hide tonight—finish the night.'
                      : isPostSoak && validNightTargets.length === 0
                        ? 'No valid Soaker target available—finish the night.'
                        : 'Lock in your move and resolve tonight.'
              }
            >
              <button
                type="button"
                aria-label="Confirm Move"
                disabled={!canConfirmNight}
                onClick={() => {
                  if (isPreClean || isPreSoak) noirAudio.playClick();
                  else noirAudio.playDawnBell();
                  onConfirmNight();
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] disabled:opacity-35 disabled:cursor-not-allowed text-[#12100E] flex items-center justify-center shadow"
              >
                {isPreClean ? (
                  <Swords className="w-4 h-4" />
                ) : isPreSoak ? (
                  <Droplets className="w-4 h-4" />
                ) : (isPostClean || isPostSoak) && validNightTargets.length === 0 ? (
                  <Sun className="w-4 h-4" />
                ) : (
                  <Check className="w-4 h-4 stroke-[2.5]" />
                )}
              </button>
            </Tooltip>
          </div>
        </div>
      );
    }

    if (game.phase === 'DAWN') {
      return (
        <div className="text-center space-y-2">
          <div className="text-xs sm:text-sm font-semibold text-[#EFE6D5]">{game.dawnHeadline}</div>
          <p className="text-[11px] text-[#A89B87] line-clamp-2">{game.dawnSubtext}</p>
          <Tooltip title="Open Day Discussion" description="Begin morning statements and accuse suspicious seats.">
            <button
              type="button"
              aria-label="Open Day Discussion"
              onClick={() => {
                noirAudio.playClick();
                onBeginDayTalk();
              }}
              className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
            >
              <MessageSquareText className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      );
    }

    if (game.phase === 'DAY_TALK') {
      const targetName =
        game.seats.find((s) => s.id === dialogueTargetId)?.name || 'Target';

      if (!human.alive) {
        return (
          <div className="text-center space-y-2">
            <div className="text-xs text-[#A89B87]">
              Observing debate ({game.daySpeechCount}/{game.maxDaySpeeches})
            </div>
            <div className="flex items-center justify-center gap-2">
              {botSpeechWaiting ? (
                <Tooltip title="Next Voice" description="Hear the next seat's statement immediately.">
                  <button
                    type="button"
                    aria-label="Next Voice"
                    onClick={() => {
                      noirAudio.playClick();
                      onSkipBotWait();
                    }}
                    className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
                  >
                    <FastForward className="w-4 h-4 text-[#D99B38]" />
                  </button>
                </Tooltip>
              ) : (
                <Tooltip title="Open Trial Vote" description="End discussion and move to elimination vote.">
                  <button
                    type="button"
                    aria-label="Open Trial Vote"
                    onClick={() => {
                      noirAudio.playClick();
                      onProceedToVote();
                    }}
                    className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
                  >
                    <Gavel className="w-4 h-4" />
                  </button>
                </Tooltip>
              )}
            </div>
          </div>
        );
      }

      if (!game.playerSpokeToday) {
        return (
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-2">
              <span className="text-[11px] font-semibold text-[#EFE6D5] truncate max-w-[175px]">
                Target: <strong className="text-[#D99B38]">{targetName}</strong>
              </span>
              <Tooltip title="Skip to Trial Vote" description="Pass discussion and open the vote immediately.">
                <button
                  type="button"
                  aria-label="Skip to Vote"
                  onClick={() => {
                    noirAudio.playClick();
                    onProceedToVote();
                  }}
                  className="w-7 h-7 rounded-lg border border-[#D9A962]/25 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
                >
                  <Gavel className="w-3.5 h-3.5 text-[#D99B38]" />
                </button>
              </Tooltip>
            </div>
            <div className="grid grid-cols-4 gap-1.5 justify-items-center">
              {PLAYER_DIALOGUES.map((opt) => {
                const msg = opt.buildText(targetName);
                return (
                  <Tooltip key={opt.action} title={opt.label} description={msg} side="bottom">
                    <button
                      type="button"
                      aria-label={opt.label}
                      onClick={() => {
                        noirAudio.playClick();
                        onPlayerDialogue(
                          opt.action,
                          opt.requiresTarget ? dialogueTargetId : null,
                          msg,
                        );
                      }}
                      className="w-8 h-8 rounded-lg border border-[#D9A962]/20 bg-[#1B1713] hover:border-[#D99B38] hover:bg-[#27211B] inline-flex items-center justify-center"
                    >
                      {renderDialogueIcon(opt.action)}
                    </button>
                  </Tooltip>
                );
              })}
            </div>
          </div>
        );
      }

      return (
        <div className="text-center space-y-2">
          <div className="text-xs text-[#A89B87]">
            {botSpeechWaiting
              ? `Speaking (${game.daySpeechCount}/${game.maxDaySpeeches})...`
              : 'Ready to vote'}
          </div>
          <div className="flex items-center justify-center gap-2.5">
            {botSpeechWaiting && (
              <Tooltip title="Next Statement" description="Advance immediately to the next seat's statement.">
                <button
                  type="button"
                  aria-label="Next Statement"
                  onClick={() => {
                    noirAudio.playClick();
                    onSkipBotWait();
                  }}
                  className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
                >
                  <FastForward className="w-4 h-4 text-[#D99B38]" />
                </button>
              </Tooltip>
            )}
            <Tooltip title="Proceed to Trial Vote" description="Move the room straight to casting elimination votes.">
              <button
                type="button"
                aria-label="Proceed to Vote"
                onClick={() => {
                  noirAudio.playClick();
                  onProceedToVote();
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
              >
                <Gavel className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </div>
      );
    }

    if (game.phase === 'DAY_VOTE') {
      if (!human.alive) {
        return (
          <div className="text-center space-y-2">
            <div className="text-xs text-[#A89B87]">You are out · Let bots vote</div>
            {accusedSeat && (
              <div className="text-[11px] font-medium text-[#F5B5B5]">
                Accused: <strong className="text-[#E06C6C]">{accusedSeat.name}</strong>
              </div>
            )}
            <Tooltip title="Tally Votes" description="Let surviving seats cast their elimination votes.">
              <button
                type="button"
                aria-label="Tally Votes"
                onClick={() => {
                  noirAudio.playGavel();
                  onCastVote('ABSTAIN');
                }}
                className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
              >
                <Gavel className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        );
      }

      const votedName = voteTargetId !== null ? game.seats[voteTargetId]?.name : null;
      return (
        <div className="text-center space-y-2">
          <div className="text-xs font-semibold text-[#EFE6D5]">Trial Vote</div>
          {accusedSeat && (
            <div className="text-[10.5px] font-medium text-[#F5B5B5]">
              Accused (Likely Target):{' '}
              <strong className="text-[#E06C6C]">
                {accusedSeat.isHuman ? 'You' : accusedSeat.name}
              </strong>
            </div>
          )}
          <p className="text-[11px] text-[#A89B87]">
            {votedName ? `Kick: ${votedName}` : 'Click a living player'}
          </p>
          <div className="flex items-center justify-center gap-2.5">
            <Tooltip title="Abstain" description="Pass this trial vote without accusing anyone.">
              <button
                type="button"
                aria-label="Abstain"
                onClick={() => {
                  noirAudio.playGavel();
                  onCastVote('ABSTAIN');
                }}
                className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
              >
                <Ban className="w-4 h-4" />
              </button>
            </Tooltip>
            <Tooltip title="Cast Vote" description="Vote to eliminate the selected player.">
              <button
                type="button"
                aria-label="Cast Vote"
                disabled={voteTargetId === null}
                onClick={() => {
                  if (voteTargetId === null) return;
                  noirAudio.playGavel();
                  onCastVote(voteTargetId);
                }}
                className="w-10 h-9 rounded-xl bg-[#C94A4A] hover:bg-[#D95B5B] disabled:opacity-35 disabled:cursor-not-allowed text-[#EFE6D5] inline-flex items-center justify-center shadow"
              >
                <Gavel className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </div>
      );
    }

    // GAME_OVER
    return (
      <div className="text-center space-y-2">
        <div
          className={`text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 ${
            humanWon ? 'text-[#5B9A72]' : 'text-[#C94A4A]'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>{humanWon ? 'Victory' : 'Defeat'}</span>
        </div>
        <p className="text-[11px] text-[#CFC3AE] line-clamp-3">{game.winReason}</p>
        <div className="flex items-center justify-center gap-2.5">
          <Tooltip title="Edit Setup" description="Go back to customize roles and difficulty.">
            <button
              type="button"
              aria-label="Edit Setup"
              onClick={() => {
                noirAudio.playClick();
                onBackToSetup();
              }}
              className="w-9 h-9 rounded-xl border border-[#D9A962]/30 bg-[#1B1713] hover:border-[#D99B38] text-[#EFE6D5] inline-flex items-center justify-center"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </Tooltip>
          <Tooltip title="Play Again" description="Start a rematch with the same roles and settings.">
            <button
              type="button"
              aria-label="Play Again"
              onClick={() => {
                noirAudio.playNightFall();
                onPlayAgainSameSetup();
              }}
              className="w-10 h-9 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] inline-flex items-center justify-center shadow"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </Tooltip>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="px-2.5 py-1 rounded-md bg-[#231F1B] border border-[#D9A962]/25 font-mono text-xs font-semibold text-[#D99B38]">
            Round {game.round} · {phaseLabels[game.phase]}
          </span>
          <span className="text-xs font-mono text-[#A89B87]">
            {aliveSeats.length}/{game.seats.length} Alive
          </span>

          {accusedSeat && (
            <span
              data-testid="accused-hud-badge"
              className="text-xs font-mono px-2 py-0.5 rounded bg-[#2A1817] border border-[#C94A4A]/55 text-[#F5B5B5] inline-flex items-center gap-1"
            >
              <Crosshair className="w-3 h-3 text-[#E06C6C]" />
              <span>Accused: {accusedSeat.isHuman ? 'You' : accusedSeat.name}</span>
            </span>
          )}

          {(humanInFireClan || gamblerRolledRole === 'burner' || gamblerRolledRole === 'soaker') && (
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#261B14] border border-[#E07A38]/40 text-[#F7B277] inline-flex items-center gap-1">
              <Flame className="w-3 h-3" />
              <span>Sprayed: {sprayedCount}</span>
            </span>
          )}

          {(human.role === 'soaker' || gamblerRolledRole === 'soaker') && (
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#152425] border border-[#4CA6A8]/45 text-[#87D6D8] inline-flex items-center gap-1">
              <Droplets className="w-3 h-3" />
              <span>Stored Gas: {human.storedGas}</span>
            </span>
          )}

          {(human.role === 'reviver' || gamblerRolledRole === 'reviver') && (
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#262013] border border-[#C9A24D]/45 text-[#E6C677] inline-flex items-center gap-1">
              <Coins className="w-3 h-3" />
              <span>Coins: {human.coins}/3</span>
            </span>
          )}

          {gamblerRolledRole && game.phase === 'NIGHT' && (
            <span
              className="text-xs font-mono px-2 py-0.5 rounded border bg-[#211C13] inline-flex items-center gap-1"
              style={{
                borderColor: `${ROLES[gamblerRolledRole].accentHex}66`,
                color: ROLES[gamblerRolledRole].accentHex,
              }}
            >
              <Dices className="w-3 h-3" />
              <span>Tonight: {ROLES[gamblerRolledRole].name} (Blind)</span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono text-[#A89B87]/85">
          {speakingSpeaker && (
            <span className="text-[#D99B38]">Speaking: {speakingSpeaker}</span>
          )}
          <span className="px-2 py-0.5 rounded border border-[#D9A962]/20 bg-[#231F1B]">
            P · Options &amp; Dossier
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-3 sm:p-4 space-y-3">
        {activeSpeech && (
          <div
            data-testid="active-speech-banner"
            className="rounded-xl border border-[#D99B38]/40 bg-[#1F1A14] px-3.5 py-2.5 space-y-1 min-w-0"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-[#D99B38]">
                {activeSpeech.speakerName}
              </span>
              {activeSpeech.isNightWhisper && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border border-[#D99B38]/45 bg-[#2A2116] text-[#F7DFB5]">
                  Night Whisper
                </span>
              )}
              {activeSpeech.isLastWords && (
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border border-[#C94A4A]/55 bg-[#2A1817] text-[#F5B5B5]">
                  Last Words
                </span>
              )}
              {(() => {
                const spSeat =
                  typeof activeSpeech.speakerId === 'number'
                    ? renderSeatsInfo[activeSpeech.speakerId]
                    : undefined;
                return (
                  <>
                    {(spSeat?.isAccused || spSeat?.anim.mode === 'accused') && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border border-[#C94A4A]/55 bg-[#2A1817] text-[#F5B5B5]">
                        Accused
                      </span>
                    )}
                    {spSeat?.anim.isSprayedVisual && (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md border border-[#E07A38]/55 bg-[#261B14] text-[#F7B277]">
                        Sprayed
                      </span>
                    )}
                  </>
                );
              })()}
            </div>
            <p className="text-xs sm:text-sm text-[#EFE6D5]/95 leading-snug">
              “{activeSpeech.text}”
            </p>
          </div>
        )}

        <Table3D
          seatsInfo={renderSeatsInfo}
          phase={game.phase}
          resetSignal={tableResetSignal}
          onSelectSeat={(seatId) => {
            const seat = game.seats[seatId];
            if (seat) handleSeatClick(seat);
          }}
          centerOverlay={renderCenterOverlay()}
        />

        <div className="sm:hidden rounded-xl border border-[#D9A962]/28 bg-[#181410] px-3.5 py-3">
          {renderCenterOverlay()}
        </div>
      </section>
    </div>
  );
};
