export type RoleId =
  | 'city_guy'
  | 'cop'
  | 'doc'
  | 'siren'
  | 'hacker'
  | 'mafia'
  | 'cleaner'
  | 'daredevil'
  | 'jester'
  | 'burner'
  | 'fire_goose'
  | 'soaker'
  | 'murder'
  | 'reviver'
  | 'gambler';

export type Difficulty = 'easy' | 'normal' | 'hard';

export type Faction = 'TOWN' | 'MAFIA' | 'BURNER' | 'MURDER' | 'JESTER' | 'REVIVER';

export type Phase = 'NIGHT' | 'DAWN' | 'DAY_TALK' | 'DAY_VOTE' | 'GAME_OVER';

export type DeathCause =
  | 'mafia_hit'
  | 'murder_strike'
  | 'burner_inferno'
  | 'daredevil_roulette'
  | 'voted_out'
  | null;

export interface RoleDefinition {
  id: RoleId;
  name: string;
  faction: Faction;
  factionLabel: string;
  summary: string;
  nightActionLabel: string | null;
  winCondition: string;
  accentHex: string;
  badgeText: string;
}

export interface CopCheck {
  targetId: number;
  targetName: string;
  suspicious: boolean;
  night: number;
}

export interface Seat {
  id: number;
  name: string;
  isHuman: boolean;
  role: RoleId;
  difficulty: Difficulty;
  alive: boolean;
  deathCause: DeathCause;
  savedTonight: boolean;
  revivedTonight: boolean;
  doused: boolean;
  dousedDaysLeft: number;
  storedGas: number;
  coins: number;
  alliedWithMafia: boolean;
  deathHiddenForDay: boolean;
  deathRevealed: boolean;
  protectedTonight: boolean;
  roleblockedTonight: boolean;
  suspicion: Record<number, number>;
  copHistory: CopCheck[];
  lastClaimedRole: RoleId | null;
  hasSpokenToday: boolean;
  votedFor: number | 'ABSTAIN' | null;
}

export type LogKind =
  | 'system'
  | 'dawn'
  | 'death'
  | 'save'
  | 'private'
  | 'dialogue'
  | 'vote'
  | 'verdict';

export interface LogEntry {
  id: string;
  round: number;
  phase: Phase;
  kind: LogKind;
  text: string;
  speakerId?: number;
  speakerName?: string;
}

export interface NightWhisper {
  id: string;
  speakerId: number;
  speakerName: string;
  text: string;
}

export interface NightAction {
  targetId: number | null;
  secondaryTargetId: number | null;
  burnerMove: 'spray' | 'ignite';
  soakerMove: 'wipe' | 'spray';
  skip: boolean;
  gamblerRolledRole?: RoleId | null;
}

export type NightWhisperCommand =
  | 'ask_should_act'
  | 'tell_go'
  | 'tell_hold'
  | 'suggest_target'
  | 'split_targets'
  | 'burner_ignite'
  | 'burner_spray_only';

export type PlayerDialogueAction =
  | 'accuse'
  | 'press'
  | 'claim_guilty'
  | 'claim_clear'
  | 'backup'
  | 'claim_honest'
  | 'defend'
  | 'silent';

export interface GameConfig {
  playerCount: number;
  roleCounts: Record<RoleId, number>;
  playerRole: RoleId | 'RANDOM';
  globalDifficulty: Difficulty;
  perBotDifficulty: Difficulty[];
  roleDifficulty?: Partial<Record<RoleId, Difficulty>>;
}

export interface KilledEntry {
  seatId: number;
  cause: string;
  deathCause: Exclude<DeathCause, null>;
}

export interface PendingNightSoak {
  nightActions: Record<number, NightAction>;
  previouslyHiddenDeadIds: number[];
  revivedIds: number[];
  savedCount: number;
  gamblerUsedSoaker?: boolean;
}

export interface PendingNightClean {
  nightActions: Record<number, NightAction>;
  previouslyHiddenDeadIds: number[];
  revivedIds: number[];
  killedList: KilledEntry[];
  savedCount: number;
  gamblerUsedCleaner?: boolean;
}

export interface GamblerNightState {
  rolledRole: RoleId;
  hasValidMove: boolean;
  reason?: string;
}

export interface GameState {
  phase: Phase;
  round: number;
  seats: Seat[];
  humanSeatId: number;
  config: GameConfig;
  logs: LogEntry[];
  dawnHeadline: string;
  dawnSubtext: string;
  nightSelection: NightAction;
  gamblerNightState?: GamblerNightState;
  pendingNightSoak?: PendingNightSoak;
  pendingNightClean?: PendingNightClean;
  botNightActions: Record<number, NightAction>;
  nightWhispers: NightWhisper[];
  daySpeechCount: number;
  maxDaySpeeches: number;
  playerSpokeToday: boolean;
  currentAccusedId: number | null;
  lastLynchedSeatId: number | null;
  winner: Faction | null;
  winReason: string;
}

export type SeatAnimMode =
  | 'idle_night'
  | 'idle_day'
  | 'aiming_target'
  | 'doused_nervous'
  | 'speaking'
  | 'accused'
  | 'vote_target'
  | 'saved_relieved'
  | 'revived_rise'
  | 'roleblocked_dizzy'
  | 'victory_celebrate'
  | 'defeat_slump'
  | 'dead_mafia_hit'
  | 'dead_murder_strike'
  | 'dead_burner_inferno'
  | 'dead_daredevil_roulette'
  | 'dead_voted_out'
  | 'dead_jester_win'
  | 'dead_hidden_shroud';

export interface SeatAnimInfo {
  mode: SeatAnimMode;
  label: string;
  targetSeatId: number | null;
  isDeadVisual: boolean;
  isSprayedVisual: boolean;
  tempRoleForProp?: RoleId | null;
}

export interface RenderSeatInfo {
  seat: Seat;
  anim: SeatAnimInfo;
  revealRole: boolean;
  isPartner: boolean;
  isSelected: boolean;
  isAccused?: boolean;
  canClick: boolean;
  isHiddenDeadForSyndicate: boolean;
  copSuspicious: boolean | null;
  partnerTargetsMe: string[];
  deathRound: number | null;
  lastStatement: string | null;
}
