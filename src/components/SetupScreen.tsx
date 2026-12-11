import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Mic, MicOff, Minus, Play, Plus, Shuffle } from 'lucide-react';
import { LAMP_IMAGE_URI } from '../assets/lampImage';
import { noirAudio } from '../audio/noirAudio';
import { DIFFICULTY_OPTIONS, ROLES, ROLE_ORDER, defaultRoleCounts } from '../data/roles';
import { sumRoleCounts } from '../engine/gameLogic';
import type { Difficulty, GameConfig, RoleId } from '../types/game';
import { RoleIcon } from './RoleIcon';

interface SetupScreenProps {
  config: GameConfig;
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onChange: (cfg: GameConfig) => void;
  onStart: () => void;
}

const MAX_PLAYERS = 24;

type SetupStep = 'roles' | 'your_role' | 'difficulty';

export const SetupScreen: React.FC<SetupScreenProps> = ({
  config,
  voiceEnabled,
  onToggleVoice,
  onChange,
  onStart,
}) => {
  const [step, setStep] = useState<SetupStep>('roles');
  const [imgError, setImgError] = useState(false);
  const totalPlayers = sumRoleCounts(config.roleCounts);
  const isValidCount = totalPlayers >= 4 && totalPlayers <= MAX_PLAYERS;

  const adjustRole = (role: RoleId, delta: number) => {
    const current = config.roleCounts[role] || 0;
    const nextVal = Math.max(0, current + delta);
    if (nextVal === current) return;
    const nextCounts = { ...config.roleCounts, [role]: nextVal };
    const nextTotal = sumRoleCounts(nextCounts);
    if (nextTotal > MAX_PLAYERS) return;
    noirAudio.playClick();
    const nextPlayerRole =
      config.playerRole !== 'RANDOM' && (nextCounts[config.playerRole] || 0) === 0
        ? 'RANDOM'
        : config.playerRole;
    onChange({
      ...config,
      playerCount: nextTotal,
      roleCounts: nextCounts,
      playerRole: nextPlayerRole,
    });
  };

  const applyPreset = (size: number, overrides?: Partial<Record<RoleId, number>>) => {
    noirAudio.playClick();
    const clampedSize = Math.min(MAX_PLAYERS, Math.max(4, size));
    const base = defaultRoleCounts(clampedSize);
    const merged: Record<RoleId, number> = overrides ? { ...base, ...overrides } : base;
    const specialCount = ROLE_ORDER.reduce(
      (sum, role) => (role === 'city_guy' ? sum : sum + (merged[role] || 0)),
      0,
    );
    merged.city_guy = Math.max(0, clampedSize - specialCount);
    const finalTotal = sumRoleCounts(merged);
    const nextPlayerRole =
      config.playerRole !== 'RANDOM' && (merged[config.playerRole] || 0) === 0
        ? 'RANDOM'
        : config.playerRole;
    onChange({
      ...config,
      playerCount: finalTotal,
      roleCounts: merged,
      playerRole: nextPlayerRole,
    });
  };

  const setGlobalDifficulty = (diff: Difficulty) => {
    noirAudio.playClick();
    const nextRoleDiff: Partial<Record<RoleId, Difficulty>> = {};
    for (const r of ROLE_ORDER) {
      nextRoleDiff[r] = diff;
    }
    onChange({
      ...config,
      globalDifficulty: diff,
      perBotDifficulty: Array.from({ length: MAX_PLAYERS - 1 }, () => diff),
      roleDifficulty: nextRoleDiff,
    });
  };

  const setRoleDifficulty = (roleId: RoleId, diff: Difficulty) => {
    noirAudio.playClick();
    onChange({
      ...config,
      roleDifficulty: {
        ...(config.roleDifficulty || {}),
        [roleId]: diff,
      },
    });
  };

  const includedRoles = ROLE_ORDER.filter((r) => (config.roleCounts[r] || 0) > 0);
  const selectedRoleDef = config.playerRole !== 'RANDOM' ? ROLES[config.playerRole] : null;

  const stepMeta: Record<SetupStep, { num: number; title: string; eyebrow: string }> = {
    roles: {
      num: 1,
      eyebrow: 'Step 1 of 3 · Roles & Player Count',
      title: 'Choose Roles & Quantities',
    },
    your_role: {
      num: 2,
      eyebrow: 'Step 2 of 3 · Your Role',
      title: 'Pick Your Own Role',
    },
    difficulty: {
      num: 3,
      eyebrow: 'Step 3 of 3 · Difficulty & Voices',
      title: 'Role Difficulty & Spoken Voices',
    },
  };

  return (
    <div className="space-y-4">
      <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] overflow-hidden">
        <div className="flex flex-col sm:flex-row items-stretch justify-between gap-4">
          <div className="flex items-center gap-4 p-4 sm:p-5 flex-1 min-w-0">
            {!imgError && (
              <img
                src={LAMP_IMAGE_URI}
                alt="Noir detective desk lamp"
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="hidden sm:block w-24 h-16 rounded-lg object-cover border border-[#D9A962]/20 shrink-0"
              />
            )}
            <div className="min-w-0 space-y-1.5">
              <div className="text-xs font-mono text-[#D99B38]">{stepMeta[step].eyebrow}</div>
              <h1 className="font-display text-2xl font-bold text-[#EFE6D5] leading-tight">
                {stepMeta[step].title}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {(['roles', 'your_role', 'difficulty'] as SetupStep[]).map((key, idx) => {
                  const labels: Record<SetupStep, string> = {
                    roles: '1. Roles',
                    your_role: '2. Your Role',
                    difficulty: '3. Difficulty & Voices',
                  };
                  const disabled = key !== 'roles' && !isValidCount;
                  const active = step === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        noirAudio.playClick();
                        setStep(key);
                      }}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors ${
                        active
                          ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                          : 'border-[#D9A962]/15 bg-[#161310] text-[#A89B87] hover:text-[#EFE6D5] disabled:opacity-40'
                      }`}
                    >
                      {labels[key]}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 px-4 pb-4 sm:p-5 border-t sm:border-t-0 sm:border-l border-[#D9A962]/12 bg-[#161310]/60 shrink-0">
            <div>
              <div className="text-xs text-[#A89B87]">Total People</div>
              <div
                className={`font-mono tabular-nums text-lg font-bold ${
                  isValidCount ? 'text-[#D99B38]' : 'text-[#C94A4A]'
                }`}
              >
                {totalPlayers} {totalPlayers === 1 ? 'Player' : 'Players'}
              </div>
            </div>

            {step === 'roles' && (
              <button
                type="button"
                disabled={!isValidCount}
                onClick={() => {
                  noirAudio.playClick();
                  setStep('your_role');
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] disabled:opacity-45 disabled:cursor-not-allowed text-[#12100E] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {step === 'your_role' && (
              <button
                type="button"
                onClick={() => {
                  noirAudio.playClick();
                  setStep('difficulty');
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Next</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {step === 'difficulty' && (
              <button
                type="button"
                onClick={() => {
                  noirAudio.playNightFall();
                  onStart();
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {step === 'roles' && (
        <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#D9A962]/12">
            <p className="text-xs sm:text-sm text-[#A89B87]">
              Set how many of each role are in the game (4 to {MAX_PLAYERS} players total).
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  applyPreset(7, {
                    siren: 1,
                    hacker: 0,
                    gambler: 0,
                    jester: 1,
                    burner: 0,
                    fire_goose: 0,
                    soaker: 0,
                    murder: 0,
                    daredevil: 0,
                    cleaner: 0,
                    reviver: 0,
                    mafia: 2,
                  })
                }
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D9A962]/20 bg-[#231F1B] hover:border-[#D99B38] text-[#EFE6D5] transition-colors"
              >
                Classic 7
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(10, {
                    mafia: 1,
                    daredevil: 1,
                    cleaner: 0,
                    burner: 1,
                    fire_goose: 1,
                    soaker: 1,
                    gambler: 1,
                    cop: 1,
                    doc: 1,
                    siren: 0,
                    hacker: 0,
                    jester: 0,
                    murder: 0,
                    reviver: 0,
                  })
                }
                className="px-3 py-1.5 text-xs rounded-lg border border-[#E07A38]/35 bg-[#231F1B] hover:border-[#E07A38] text-[#EFE6D5] transition-colors"
              >
                Fire &amp; Roulette 10
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(15, {
                    cop: 1,
                    doc: 1,
                    siren: 1,
                    hacker: 1,
                    gambler: 1,
                    mafia: 2,
                    cleaner: 1,
                    daredevil: 1,
                    jester: 1,
                    burner: 1,
                    fire_goose: 1,
                    soaker: 1,
                    murder: 1,
                    reviver: 1,
                  })
                }
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D9A962]/20 bg-[#231F1B] hover:border-[#D99B38] text-[#EFE6D5] transition-colors"
              >
                All Roles 15
              </button>
              <button
                type="button"
                onClick={() =>
                  applyPreset(24, {
                    cop: 2,
                    doc: 2,
                    siren: 1,
                    hacker: 1,
                    gambler: 2,
                    mafia: 3,
                    cleaner: 1,
                    daredevil: 1,
                    jester: 1,
                    burner: 1,
                    fire_goose: 1,
                    soaker: 1,
                    murder: 1,
                    reviver: 1,
                  })
                }
                className="px-3 py-1.5 text-xs rounded-lg border border-[#D99B38]/35 bg-[#231F1B] hover:border-[#D99B38] text-[#EFE6D5] transition-colors"
              >
                Grand Table 24
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {ROLE_ORDER.map((roleId) => {
              const def = ROLES[roleId];
              const count = config.roleCounts[roleId] || 0;
              return (
                <div
                  key={roleId}
                  className={`rounded-lg border p-3.5 flex items-center justify-between gap-3 transition-colors ${
                    count > 0
                      ? 'border-[#D9A962]/30 bg-[#231F1B]'
                      : 'border-[#D9A962]/10 bg-[#181512] opacity-75'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <RoleIcon
                        role={roleId}
                        className="w-4 h-4 shrink-0"
                        style={{ color: def.accentHex }}
                      />
                      <span className="font-semibold text-sm text-[#EFE6D5]">{def.name}</span>
                      <span className="text-[11px] font-medium" style={{ color: def.accentHex }}>
                        {def.factionLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#A89B87] mt-1 line-clamp-2">{def.summary}</p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label={`Remove ${def.name}`}
                      disabled={count <= 0}
                      onClick={() => adjustRole(roleId, -1)}
                      className="w-8 h-8 rounded border border-[#D9A962]/20 bg-[#1A1714] flex items-center justify-center text-[#EFE6D5] hover:border-[#D99B38] disabled:opacity-35"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono tabular-nums text-sm font-bold text-[#EFE6D5]">
                      {count}
                    </span>
                    <button
                      type="button"
                      aria-label={`Add ${def.name}`}
                      disabled={totalPlayers >= MAX_PLAYERS}
                      onClick={() => adjustRole(roleId, 1)}
                      className="w-8 h-8 rounded border border-[#D9A962]/20 bg-[#1A1714] flex items-center justify-center text-[#EFE6D5] hover:border-[#D99B38] disabled:opacity-35"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#D9A962]/12">
            <span className="text-xs text-[#A89B87]">
              {isValidCount
                ? `Ready: ${totalPlayers} players (${totalPlayers - 1} bots + you).`
                : 'Add at least 4 roles total to continue.'}
            </span>
            <button
              type="button"
              disabled={!isValidCount}
              onClick={() => {
                noirAudio.playClick();
                setStep('your_role');
              }}
              className="px-6 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] disabled:opacity-45 disabled:cursor-not-allowed text-[#12100E] font-semibold text-sm flex items-center gap-2 transition-colors"
            >
              <span>Next: Your Role</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {step === 'your_role' && (
        <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-5 space-y-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#EFE6D5]">
              Choose Your Role
            </h2>
            <p className="text-xs text-[#A89B87] mt-0.5">
              Pick from the {includedRoles.length} role(s) included in Step 1, or deal randomly.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            <button
              type="button"
              onClick={() => {
                noirAudio.playClick();
                onChange({ ...config, playerRole: 'RANDOM' });
              }}
              className={`px-3.5 py-3 rounded-lg border text-xs font-medium flex items-center gap-2.5 transition-colors ${
                config.playerRole === 'RANDOM'
                  ? 'border-[#D99B38] bg-[#D99B38]/16 text-[#EFE6D5]'
                  : 'border-[#D9A962]/15 bg-[#231F1B] text-[#A89B87] hover:text-[#EFE6D5]'
              }`}
            >
              <Shuffle className="w-4 h-4 text-[#D99B38] shrink-0" />
              <div className="text-left">
                <div className="text-[#EFE6D5] font-semibold">Random</div>
                <div className="text-[11px] text-[#A89B87]">Any role in pool</div>
              </div>
            </button>

            {includedRoles.map((roleId) => {
              const def = ROLES[roleId];
              const selected = config.playerRole === roleId;
              return (
                <button
                  key={roleId}
                  type="button"
                  onClick={() => {
                    noirAudio.playClick();
                    onChange({ ...config, playerRole: roleId });
                  }}
                  className={`px-3.5 py-3 rounded-lg border text-xs font-medium flex items-center gap-2.5 text-left transition-colors ${
                    selected
                      ? 'border-[#D99B38] bg-[#D99B38]/16 text-[#EFE6D5]'
                      : 'border-[#D9A962]/15 bg-[#231F1B] text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <RoleIcon
                    role={roleId}
                    className="w-4 h-4 shrink-0"
                    style={{ color: def.accentHex }}
                  />
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-[#EFE6D5]">{def.name}</div>
                    <div className="text-[11px] text-[#A89B87]">
                      {config.roleCounts[roleId]} in pool
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-lg border border-[#D9A962]/15 bg-[#231F1B] p-4 space-y-1.5">
            {selectedRoleDef ? (
              <>
                <div className="flex items-center gap-2">
                  <RoleIcon
                    role={selectedRoleDef.id}
                    className="w-4 h-4"
                    style={{ color: selectedRoleDef.accentHex }}
                  />
                  <span className="font-semibold text-sm text-[#EFE6D5]">
                    {selectedRoleDef.name}
                  </span>
                  <span className="text-xs font-medium" style={{ color: selectedRoleDef.accentHex }}>
                    {selectedRoleDef.badgeText}
                  </span>
                </div>
                <p className="text-xs text-[#A89B87]">{selectedRoleDef.summary}</p>
                <p className="text-xs text-[#EFE6D5]/85">
                  <strong className="text-[#D99B38]">Goal:</strong> {selectedRoleDef.winCondition}
                </p>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2">
                  <Shuffle className="w-4 h-4 text-[#D99B38]" />
                  <span className="font-semibold text-sm text-[#EFE6D5]">Random Assignment</span>
                </div>
                <p className="text-xs text-[#A89B87]">
                  You will be dealt one secret role at random from the {totalPlayers} cards configured
                  in Step 1.
                </p>
              </>
            )}
          </div>

          <div className="pt-2 border-t border-[#D9A962]/12 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                noirAudio.playClick();
                setStep('roles');
              }}
              className="px-4 py-2.5 rounded-lg border border-[#D9A962]/25 bg-[#231F1B] hover:border-[#D99B38] text-xs font-semibold text-[#EFE6D5] flex items-center gap-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Roles</span>
            </button>
            <button
              type="button"
              onClick={() => {
                noirAudio.playClick();
                setStep('difficulty');
              }}
              className="px-6 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm flex items-center gap-2"
            >
              <span>Next: Difficulty &amp; Voices</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {step === 'difficulty' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <section className="lg:col-span-7 rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#EFE6D5]">
                How Hard Each Role Is
              </h2>
              <p className="text-xs text-[#A89B87] mt-0.5">
                Set a baseline difficulty or customize how sharp each role&apos;s bot players play.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 p-1 rounded-lg bg-[#231F1B] border border-[#D9A962]/15">
              {DIFFICULTY_OPTIONS.map((opt) => {
                const active = config.globalDifficulty === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGlobalDifficulty(opt.id)}
                    className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors ${
                      active
                        ? 'bg-[#D99B38] text-[#12100E]'
                        : 'text-[#A89B87] hover:text-[#EFE6D5]'
                    }`}
                  >
                    All {opt.label}
                  </button>
                );
              })}
            </div>

            <p className="text-xs text-[#A89B87]">
              {DIFFICULTY_OPTIONS.find((o) => o.id === config.globalDifficulty)?.note}
            </p>

            <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1 pt-2 border-t border-[#D9A962]/12">
              {includedRoles.map((roleId) => {
                const def = ROLES[roleId];
                const roleDiff = config.roleDifficulty?.[roleId] || config.globalDifficulty;
                return (
                  <div
                    key={roleId}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#231F1B] border border-[#D9A962]/12 px-3 py-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RoleIcon
                        role={roleId}
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: def.accentHex }}
                      />
                      <span className="text-xs font-medium text-[#EFE6D5] truncate">
                        {def.name}
                      </span>
                      <span className="text-[11px] font-mono text-[#A89B87]">
                        ×{config.roleCounts[roleId]}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {(['easy', 'normal', 'hard'] as Difficulty[]).map((level) => (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setRoleDifficulty(roleId, level)}
                          className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize ${
                            roleDiff === level
                              ? 'bg-[#D99B38] text-[#12100E] font-semibold'
                              : 'bg-[#1A1714] text-[#A89B87] hover:text-[#EFE6D5]'
                          }`}
                        >
                          {level}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="lg:col-span-5 rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-5 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#EFE6D5]">
                Spoken Voices &amp; Launch
              </h2>
              <p className="text-xs text-[#A89B87] mt-0.5">
                Configure dialogue voice synthesis before opening the match.
              </p>
            </div>

            <div className="rounded-lg border border-[#D9A962]/15 bg-[#231F1B] p-4 flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                {voiceEnabled ? (
                  <Mic className="w-4 h-4 text-[#D99B38] mt-0.5 shrink-0" />
                ) : (
                  <MicOff className="w-4 h-4 text-[#A89B87] mt-0.5 shrink-0" />
                )}
                <div>
                  <div className="text-xs font-semibold text-[#EFE6D5]">
                    Spoken Voices
                  </div>
                  <div className="text-[11px] text-[#A89B87] mt-0.5">
                    Read statements aloud during Dawn and Day discussion.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleVoice}
                className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                  voiceEnabled
                    ? 'border-[#D99B38] bg-[#D99B38] text-[#12100E]'
                    : 'border-[#D9A962]/20 bg-[#1A1714] text-[#A89B87] hover:text-[#EFE6D5]'
                }`}
              >
                {voiceEnabled ? 'Voices On' : 'Voices Off'}
              </button>
            </div>

            <div className="rounded-lg border border-[#D9A962]/12 bg-[#161310] p-3.5 space-y-1 text-xs text-[#A89B87]">
              <div>
                Players: <strong className="text-[#EFE6D5]">{totalPlayers}</strong>
              </div>
              <div>
                Your Role:{' '}
                <strong className="text-[#D99B38]">
                  {selectedRoleDef ? selectedRoleDef.name : 'Random'}
                </strong>
              </div>
              <div className="text-[11px] pt-1">
                Press <kbd className="px-1.5 py-0.5 rounded bg-[#231F1B] border border-[#D9A962]/25 font-mono text-[10px] text-[#EFE6D5]">Esc</kbd> anytime during gameplay to open options and settings.
              </div>
            </div>

            <div className="pt-2 border-t border-[#D9A962]/12 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  noirAudio.playClick();
                  setStep('your_role');
                }}
                className="px-4 py-2.5 rounded-lg border border-[#D9A962]/25 bg-[#231F1B] hover:border-[#D99B38] text-xs font-semibold text-[#EFE6D5] flex items-center gap-2"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  noirAudio.playNightFall();
                  onStart();
                }}
                className="px-6 py-2.5 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm flex items-center gap-2"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Start Match</span>
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
