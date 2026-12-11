import React, { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Coins,
  Compass,
  Droplets,
  Flame,
  LayoutGrid,
  MessageSquareText,
  Mic,
  MicOff,
  Play,
  RotateCcw,
  ScrollText,
  Send,
  Shield,
  SlidersHorizontal,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { noirAudio } from './audio/noirAudio';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameBoard } from './components/GameBoard';
import { RoleGuide } from './components/RoleGuide';
import { RoleIcon } from './components/RoleIcon';
import { SetupScreen } from './components/SetupScreen';
import { StartScreen } from './components/StartScreen';
import { Tooltip } from './components/Tooltip';
import { ROLES, ROLE_ORDER } from './data/roles';
import {
  advanceBotSpeech,
  buildMafiaAlliance,
  castVote,
  createDefaultConfig,
  createDefaultNightAction,
  createMatch,
  describeNightAction,
  isCleanerActingAsLastMafia,
  isFireClan,
  knowsPartner,
  resolveNight,
  sendNightWhisper,
  submitHumanSpeech,
  triggerHumanGamblerRoll,
} from './engine/gameLogic';
import type { GameConfig, GameState, PlayerDialogueAction } from './types/game';

export function App() {
  const autostart =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [config, setConfig] = useState<GameConfig>(() => createDefaultConfig());
  const [onStartScreen, setOnStartScreen] = useState<boolean>(() => !autostart);
  const [game, setGame] = useState<GameState | null>(() =>
    autostart ? createMatch(createDefaultConfig()) : null,
  );
  const [activeTab, setActiveTab] = useState<'table' | 'guide'>('table');
  const [muted, setMuted] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [speakingSpeaker, setSpeakingSpeaker] = useState<string | null>(null);
  const [pMenuOpen, setPMenuOpen] = useState(false);
  const [pMenuTab, setPMenuTab] = useState<'options' | 'role' | 'log' | 'comms'>('options');
  const [tableResetSignal, setTableResetSignal] = useState(0);
  const [whisperTargetId, setWhisperTargetId] = useState<number>(1);

  const lastSpokenLogId = useRef<string | null>(null);
  const speechTimerRef = useRef<number | null>(null);

  const clearSpeechTimer = () => {
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!game) {
      setPMenuOpen(false);
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== 'p' && e.key !== 'P') return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      e.preventDefault();
      noirAudio.playClick();
      if (activeTab === 'guide') {
        setActiveTab('table');
        setPMenuTab('options');
        setPMenuOpen(true);
      } else {
        setPMenuOpen((prev) => {
          const next = !prev;
          if (next) setPMenuTab('options');
          return next;
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [game, activeTab]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.body.dataset.state =
      activeTab === 'guide'
        ? 'guide'
        : game
          ? game.phase === 'GAME_OVER'
            ? 'gameover'
            : 'playing'
          : onStartScreen
            ? 'start'
            : 'setup';
    document.body.dataset.phase = game ? game.phase : onStartScreen ? 'START' : 'SETUP';
  }, [activeTab, game, onStartScreen]);

  const toggleMuted = () => {
    const nextMuted = !muted;
    noirAudio.muted = nextMuted;
    setMuted(nextMuted);
    if (nextMuted) {
      noirAudio.stopSpeech();
      setSpeakingSpeaker(null);
    } else {
      noirAudio.playClick();
    }
  };

  const toggleVoice = () => {
    const nextVoice = !voiceEnabled;
    noirAudio.voiceEnabled = nextVoice;
    setVoiceEnabled(nextVoice);
    if (nextVoice) {
      noirAudio.playClick();
    } else {
      noirAudio.stopSpeech();
      setSpeakingSpeaker(null);
    }
  };

  useEffect(() => {
    if (!game) {
      lastSpokenLogId.current = null;
      setSpeakingSpeaker(null);
      noirAudio.stopSpeech();
      clearSpeechTimer();
      return;
    }
    const latest = game.logs[game.logs.length - 1];
    const isNewLog = Boolean(latest && latest.id !== lastSpokenLogId.current);

    const scheduleBotSpeech = (delayMs: number) => {
      clearSpeechTimer();
      if (
        game.phase === 'DAY_TALK' &&
        (game.daySpeechCount < game.maxDaySpeeches) &&
        game.seats.some((s) => s.alive && !s.isHuman && !s.hasSpokenToday)
      ) {
        speechTimerRef.current = window.setTimeout(() => {
          setGame((prev) => (prev && prev.phase === 'DAY_TALK' ? advanceBotSpeech(prev) : prev));
        }, delayMs);
      }
    };

    if (
      isNewLog &&
      latest &&
      (latest.kind === 'dialogue' ||
        latest.kind === 'verdict' ||
        latest.kind === 'death' ||
        latest.kind === 'dawn') &&
      voiceEnabled &&
      !muted
    ) {
      lastSpokenLogId.current = latest.id;
      const speakerLabel = latest.kind === 'dialogue' ? latest.speakerName || 'Speaker' : 'Narrator';
      setSpeakingSpeaker(speakerLabel);
      if (
        noirAudio.speakLine(latest.text, latest.speakerId ?? 0, () => {
          setSpeakingSpeaker(null);
          scheduleBotSpeech(350);
        })
      ) {
        return () => clearSpeechTimer();
      }
      setSpeakingSpeaker(null);
    } else if (latest) {
      lastSpokenLogId.current = latest.id;
    }

    scheduleBotSpeech(650);
    return () => clearSpeechTimer();
  }, [game, voiceEnabled, muted]);

  useEffect(() => {
    if (!game || game.phase !== 'GAME_OVER') return;
    const human = game.seats[game.humanSeatId];
    const won =
      game.winner === 'JESTER'
        ? human.role === 'jester' && !human.alive && game.lastLynchedSeatId === human.id
        : human.role === 'reviver'
          ? human.alliedWithMafia
            ? game.winner === 'MAFIA'
            : human.alive
          : game.winner === ROLES[human.role].faction;
    noirAudio.playVictory(won);
  }, [game]);

  const startMatch = () => {
    clearSpeechTimer();
    noirAudio.stopSpeech();
    setSpeakingSpeaker(null);
    setOnStartScreen(false);
    setActiveTab('table');
    setPMenuOpen(false);
    setPMenuTab('options');
    setGame(createMatch(config));
  };

  const resetOrExit = () => {
    noirAudio.playClick();
    clearSpeechTimer();
    noirAudio.stopSpeech();
    setSpeakingSpeaker(null);
    setActiveTab('table');
    setPMenuOpen(false);
    setPMenuTab('options');
    if (game) {
      setGame(null);
      setOnStartScreen(true);
    } else {
      setConfig(createDefaultConfig());
      setOnStartScreen(true);
    }
  };

  const handleProceedToVote = () => {
    if (!game) return;
    clearSpeechTimer();
    noirAudio.stopSpeech();
    setSpeakingSpeaker(null);
    if (!game.seats[game.humanSeatId].alive) {
      setGame((prev) => (prev ? castVote(prev, 'ABSTAIN') : prev));
      return;
    }
    setGame((prev) => (prev ? { ...prev, phase: 'DAY_VOTE' } : prev));
  };

  const handlePlayerDialogue = (
    action: PlayerDialogueAction,
    targetId: number | null,
    text: string,
  ) => {
    clearSpeechTimer();
    setGame((prev) => (prev ? submitHumanSpeech(prev, action, targetId, text) : prev));
  };

  return (
    <div className="min-h-screen bg-[#12100E] text-[#EFE6D5] relative">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 lamp-vignette" />
      <div
        className={`relative max-w-[1260px] mx-auto px-4 sm:px-6 ${
          game ? 'pt-4 sm:pt-5 pb-8' : 'pb-12'
        }`}
      >
        {!game && (
          <header className="flex items-center justify-between gap-4 sm:gap-8 py-4 border-b border-[#D9A962]/18 mb-5">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('table');
              if (!game) setOnStartScreen(true);
            }}
            className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[#EFE6D5] whitespace-nowrap shrink-0"
          >
            Midnight Dossier
          </a>

          <nav className="flex items-center gap-2 sm:gap-2.5 text-[#A89B87]">
            <Tooltip
              title="Match Table"
              description="Open the active game table or pre-match setup."
              side="bottom"
            >
              <button
                type="button"
                aria-label="Match"
                onClick={() => {
                  noirAudio.playClick();
                  setActiveTab('table');
                }}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  activeTab === 'table'
                    ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                    : 'border-[#D9A962]/18 bg-[#1A1714] hover:border-[#D99B38] hover:text-[#EFE6D5]'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip
              title="Role Dossier Guide"
              description={`Browse all ${ROLE_ORDER.length} roles, night powers, and win conditions.`}
              side="bottom"
            >
              <button
                type="button"
                aria-label="Roles"
                onClick={() => {
                  noirAudio.playClick();
                  setActiveTab('guide');
                }}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  activeTab === 'guide'
                    ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                    : 'border-[#D9A962]/18 bg-[#1A1714] hover:border-[#D99B38] hover:text-[#EFE6D5]'
                }`}
              >
                <BookOpen className="w-4 h-4" />
              </button>
            </Tooltip>

            <Tooltip
              title={voiceEnabled && !muted ? 'Spoken Voices: On' : 'Spoken Voices: Off'}
              description="Toggle spoken dialogue voices during Dawn and Day Talk."
              side="bottom"
            >
              <button
                type="button"
                aria-label="Toggle Spoken Voices"
                onClick={toggleVoice}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  voiceEnabled && !muted
                    ? 'border-[#D99B38]/60 bg-[#261E14] text-[#D99B38]'
                    : 'border-[#D9A962]/18 bg-[#1A1714] text-[#A89B87]/70 hover:text-[#EFE6D5]'
                }`}
              >
                {voiceEnabled && !muted ? (
                  <Mic className="w-4 h-4" />
                ) : (
                  <MicOff className="w-4 h-4" />
                )}
              </button>
            </Tooltip>

            <Tooltip
              title={muted ? 'Sound: Muted' : 'Sound: On'}
              description="Toggle noir chimes, clicks, and audio effects."
              side="bottom"
            >
              <button
                type="button"
                aria-label="Toggle Sound"
                onClick={toggleMuted}
                className={`w-9 h-9 rounded-lg border flex items-center justify-center transition-colors ${
                  muted
                    ? 'border-[#C94A4A]/40 bg-[#281818] text-[#C94A4A]'
                    : 'border-[#D9A962]/25 bg-[#1A1714] text-[#EFE6D5] hover:border-[#D99B38]'
                }`}
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </Tooltip>
          </nav>

          <div className="shrink-0">
            <Tooltip
              title={game ? 'New Match' : 'Reset Setup'}
              description={
                game
                  ? 'Exit this match and return to setup.'
                  : 'Restore default role counts and match options.'
              }
              side="bottom"
              align="right"
            >
              <button
                type="button"
                aria-label={game ? 'New Match' : 'Reset'}
                onClick={resetOrExit}
                className="w-9 h-9 rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] flex items-center justify-center transition-colors shrink-0"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </Tooltip>
          </div>
        </header>
        )}

        <main>
          <ErrorBoundary
            onRecover={() => {
              clearSpeechTimer();
              noirAudio.stopSpeech();
              setGame(null);
              setOnStartScreen(true);
              setActiveTab('table');
              setPMenuOpen(false);
            }}
          >
            {activeTab === 'guide' ? (
              <RoleGuide onBack={() => setActiveTab('table')} />
            ) : game ? (
              <GameBoard
                game={game}
                speakingSpeaker={speakingSpeaker}
                tableResetSignal={tableResetSignal}
                onSelectNightTarget={(targetId) =>
                  setGame((prev) => {
                    if (!prev) return prev;
                    if (targetId === null) {
                      return {
                        ...prev,
                        nightSelection: {
                          ...prev.nightSelection,
                          targetId: null,
                          secondaryTargetId: null,
                        },
                      };
                    }
                    const effectiveRole = prev.pendingNightClean?.gamblerUsedCleaner
                      ? 'cleaner'
                      : prev.pendingNightSoak?.gamblerUsedSoaker
                        ? 'soaker'
                        : prev.gamblerNightState?.rolledRole ?? prev.seats[prev.humanSeatId]?.role;
                    if (effectiveRole === 'hacker') {
                      const picked = [
                        prev.nightSelection.targetId,
                        prev.nightSelection.secondaryTargetId,
                      ].filter((x): x is number => x !== null);
                      const next = picked.includes(targetId)
                        ? picked.filter((x) => x !== targetId)
                        : picked.length < 2
                          ? [...picked, targetId]
                          : [picked[1], targetId];
                      return {
                        ...prev,
                        nightSelection: {
                          ...prev.nightSelection,
                          targetId: next[0] ?? null,
                          secondaryTargetId: next[1] ?? null,
                        },
                      };
                    }
                    return {
                      ...prev,
                      nightSelection: {
                        ...prev.nightSelection,
                        targetId,
                        secondaryTargetId: null,
                      },
                    };
                  })
                }
                onSelectBurnerMove={(burnerMove) =>
                  setGame((prev) =>
                    prev
                      ? {
                          ...prev,
                          nightSelection: { ...prev.nightSelection, burnerMove, skip: false },
                        }
                      : prev,
                  )
                }
                onSelectSoakerMove={(soakerMove) =>
                  setGame((prev) =>
                    prev
                      ? {
                          ...prev,
                          nightSelection: { ...prev.nightSelection, soakerMove, skip: false },
                        }
                      : prev,
                  )
                }
                onGamblerRoll={() =>
                  setGame((prev) => (prev ? triggerHumanGamblerRoll(prev) : prev))
                }
                onBuildMafiaAlliance={() =>
                  setGame((prev) => (prev ? buildMafiaAlliance(prev) : prev))
                }
                onSkipNight={() => {
                  clearSpeechTimer();
                  noirAudio.stopSpeech();
                  setGame((prev) =>
                    prev
                      ? resolveNight({
                          ...prev,
                          nightSelection: {
                            ...createDefaultNightAction(prev.seats[prev.humanSeatId], prev.seats),
                            targetId: null,
                            secondaryTargetId: null,
                            skip: true,
                          },
                        })
                      : prev,
                  );
                }}
                onConfirmNight={() => {
                  clearSpeechTimer();
                  noirAudio.stopSpeech();
                  setGame((prev) => (prev ? resolveNight(prev) : prev));
                }}
                onBeginDayTalk={() => {
                  noirAudio.stopSpeech();
                  setGame((prev) => (prev ? { ...prev, phase: 'DAY_TALK' } : prev));
                }}
                onPlayerDialogue={handlePlayerDialogue}
                onSkipBotWait={() => {
                  clearSpeechTimer();
                  noirAudio.stopSpeech();
                  setGame((prev) => (prev ? advanceBotSpeech(prev) : prev));
                }}
                onProceedToVote={handleProceedToVote}
                onCastVote={(vote) => {
                  clearSpeechTimer();
                  noirAudio.stopSpeech();
                  setGame((prev) => (prev ? castVote(prev, vote) : prev));
                }}
                onPlayAgainSameSetup={startMatch}
                onBackToSetup={() => {
                  clearSpeechTimer();
                  noirAudio.stopSpeech();
                  setPMenuOpen(false);
                  setGame(null);
                  setOnStartScreen(false);
                }}
              />
            ) : onStartScreen ? (
              <StartScreen
                playerCount={config.playerCount}
                onQuickStart={startMatch}
                onCustomize={() => setOnStartScreen(false)}
                onOpenGuide={() => setActiveTab('guide')}
              />
            ) : (
              <SetupScreen
                config={config}
                voiceEnabled={voiceEnabled}
                onToggleVoice={toggleVoice}
                onChange={setConfig}
                onStart={startMatch}
              />
            )}
          </ErrorBoundary>
        </main>
      </div>

      {game && pMenuOpen && activeTab === 'table' && (() => {
        const human = game.seats[game.humanSeatId];
        const humanRoleDef = ROLES[human.role];
        const aliveSeats = game.seats.filter((s) => s.alive);
        const partners = aliveSeats.filter((s) => !s.isHuman && knowsPartner(human, s));
        const canComms =
          game.phase === 'NIGHT' &&
          !game.pendingNightClean &&
          !game.pendingNightSoak &&
          human.alive &&
          partners.length > 0;
        const effectiveTab = pMenuTab === 'comms' && !canComms ? 'options' : pMenuTab;
        const whisperTargets = aliveSeats.filter((s) => !s.isHuman && !knowsPartner(human, s));
        const activeWhisperTargetId = whisperTargets.some((s) => s.id === whisperTargetId)
          ? whisperTargetId
          : (whisperTargets[0]?.id ?? 1);
        const humanLastMafia = isCleanerActingAsLastMafia(human, game.seats);

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Match Menu and Dossier"
            onClick={() => {
              noirAudio.playClick();
              setPMenuOpen(false);
            }}
            className="fixed inset-0 z-50 bg-[#0B0908]/80 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-2xl border border-[#D9A962]/30 bg-[#171411] p-5 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-[#D9A962]/15 shrink-0">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#EFE6D5]">
                    Match Menu &amp; Dossier
                  </h2>
                  <p className="text-xs text-[#A89B87]">
                    Round {game.round} · {aliveSeats.length}/{game.seats.length} Alive
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={() => {
                    noirAudio.playClick();
                    setPMenuOpen(false);
                  }}
                  className="w-8 h-8 rounded-lg border border-[#D9A962]/20 bg-[#231F1B] hover:border-[#D99B38] text-[#A89B87] hover:text-[#EFE6D5] flex items-center justify-center transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    noirAudio.playClick();
                    setPMenuTab('options');
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    effectiveTab === 'options'
                      ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                      : 'border-[#D9A962]/20 bg-[#201C18] text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Options</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    noirAudio.playClick();
                    setPMenuTab('role');
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    effectiveTab === 'role'
                      ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                      : 'border-[#D9A962]/20 bg-[#201C18] text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Your Role</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    noirAudio.playClick();
                    setPMenuTab('log');
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                    effectiveTab === 'log'
                      ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                      : 'border-[#D9A962]/20 bg-[#201C18] text-[#A89B87] hover:text-[#EFE6D5]'
                  }`}
                >
                  <ScrollText className="w-3.5 h-3.5" />
                  <span>Case Log ({game.logs.length})</span>
                </button>

                {canComms && (
                  <button
                    type="button"
                    onClick={() => {
                      noirAudio.playClick();
                      setPMenuTab('comms');
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                      effectiveTab === 'comms'
                        ? 'border-[#D99B38] bg-[#2D2418] text-[#D99B38]'
                        : 'border-[#D9A962]/20 bg-[#201C18] text-[#A89B87] hover:text-[#EFE6D5]'
                    }`}
                  >
                    <MessageSquareText className="w-3.5 h-3.5" />
                    <span>Partner Comms</span>
                  </button>
                )}
              </div>

              <div className="flex-1 overflow-y-auto pr-0.5 space-y-3">
                {effectiveTab === 'options' && (
                  <div className="space-y-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        noirAudio.playClick();
                        setPMenuOpen(false);
                      }}
                      className="w-full rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold px-4 py-3 text-sm flex items-center justify-center gap-2 transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      <span>Resume Match</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={toggleVoice}
                        className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors flex items-center gap-2.5 ${
                          voiceEnabled && !muted
                            ? 'border-[#D99B38]/60 bg-[#261E14] text-[#EFE6D5]'
                            : 'border-[#D9A962]/20 bg-[#201C18] text-[#A89B87] hover:text-[#EFE6D5]'
                        }`}
                      >
                        {voiceEnabled && !muted ? (
                          <Mic className="w-4 h-4 text-[#D99B38] shrink-0" />
                        ) : (
                          <MicOff className="w-4 h-4 text-[#A89B87] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Spoken Voices</div>
                          <div className="text-[11px] opacity-80">
                            {voiceEnabled && !muted ? 'On' : 'Off'}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={toggleMuted}
                        className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors flex items-center gap-2.5 ${
                          muted
                            ? 'border-[#C94A4A]/45 bg-[#281818] text-[#F2B8B8]'
                            : 'border-[#D9A962]/25 bg-[#201C18] text-[#EFE6D5] hover:border-[#D99B38]'
                        }`}
                      >
                        {muted ? (
                          <VolumeX className="w-4 h-4 text-[#C94A4A] shrink-0" />
                        ) : (
                          <Volume2 className="w-4 h-4 text-[#D99B38] shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">Sound Effects</div>
                          <div className="text-[11px] opacity-80">{muted ? 'Muted' : 'On'}</div>
                        </div>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        noirAudio.playClick();
                        setTableResetSignal((n) => n + 1);
                        setPMenuOpen(false);
                      }}
                      className="w-full rounded-xl border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-4 py-2.5 text-sm font-medium flex items-center gap-2.5 transition-colors"
                    >
                      <Compass className="w-4 h-4 text-[#D99B38]" />
                      <span>Reset Camera Angle</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        noirAudio.playClick();
                        setPMenuOpen(false);
                        setActiveTab('guide');
                      }}
                      className="w-full rounded-xl border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-4 py-2.5 text-sm font-medium flex items-center gap-2.5 transition-colors"
                    >
                      <BookOpen className="w-4 h-4 text-[#D99B38]" />
                      <span>Role Dossier Guide</span>
                    </button>

                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          noirAudio.playClick();
                          clearSpeechTimer();
                          noirAudio.stopSpeech();
                          setSpeakingSpeaker(null);
                          setPMenuOpen(false);
                          setActiveTab('table');
                          setGame(null);
                          setOnStartScreen(false);
                        }}
                        className="rounded-xl border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 text-[#D99B38]" />
                        <span>Edit Setup</span>
                      </button>

                      <button
                        type="button"
                        onClick={resetOrExit}
                        className="rounded-xl border border-[#C94A4A]/40 bg-[#2A1817] hover:border-[#C94A4A] text-[#F5D6D6] px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Exit to Title</span>
                      </button>
                    </div>
                  </div>
                )}

                {effectiveTab === 'role' && (
                  <div className="rounded-xl border border-[#D9A962]/20 bg-[#1C1814] p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div
                          className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: `${humanRoleDef.accentHex}55`,
                            backgroundColor: `${humanRoleDef.accentHex}18`,
                          }}
                        >
                          <RoleIcon
                            role={human.role}
                            className="w-5 h-5"
                            style={{ color: humanRoleDef.accentHex }}
                          />
                        </div>
                        <div>
                          <div className="font-display text-lg font-bold text-[#EFE6D5]">
                            {humanRoleDef.name}
                          </div>
                          <div
                            className="text-[11px] font-semibold"
                            style={{ color: humanRoleDef.accentHex }}
                          >
                            {humanRoleDef.badgeText}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-mono px-2 py-0.5 rounded border ${
                          human.alive
                            ? 'border-[#5B9A72]/45 bg-[#16221B] text-[#8CD1A4]'
                            : 'border-[#C94A4A]/45 bg-[#281818] text-[#F2B8B8]'
                        }`}
                      >
                        {human.alive ? 'Alive' : 'Eliminated'}
                      </span>
                    </div>

                    <p className="text-xs text-[#CFC3AE] leading-relaxed">{humanRoleDef.summary}</p>

                    <div className="rounded-lg border border-[#D9A962]/15 bg-[#15120F] px-3 py-2 text-xs text-[#E7D8BE]">
                      <span className="font-semibold text-[#D99B38]">Win Condition: </span>
                      {humanRoleDef.winCondition}
                    </div>

                    {humanLastMafia && (
                      <div className="rounded-lg border border-[#C94A4A]/45 bg-[#2A1817] px-3 py-2 text-xs text-[#F5C6C6]">
                        You are the Last Mafia standing—you now execute the Syndicate Hit each night.
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {human.doused && (
                        <span className="text-[11px] font-mono px-2 py-1 rounded border border-[#E07A38]/45 bg-[#261B14] text-[#F7B277] inline-flex items-center gap-1">
                          <Flame className="w-3 h-3" />
                          <span>Currently Sprayed</span>
                        </span>
                      )}
                      {human.role === 'soaker' && (
                        <span className="text-[11px] font-mono px-2 py-1 rounded border border-[#4CA6A8]/45 bg-[#152425] text-[#87D6D8] inline-flex items-center gap-1">
                          <Droplets className="w-3 h-3" />
                          <span>Stored Gas: {human.storedGas}</span>
                        </span>
                      )}
                      {human.role === 'reviver' && (
                        <span className="text-[11px] font-mono px-2 py-1 rounded border border-[#C9A24D]/45 bg-[#262013] text-[#E6C677] inline-flex items-center gap-1">
                          <Coins className="w-3 h-3" />
                          <span>Coins: {human.coins}/3</span>
                        </span>
                      )}
                    </div>

                    {partners.length > 0 && (
                      <div className="pt-2 border-t border-[#D9A962]/12 space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#D99B38] flex items-center gap-1.5">
                          <Users className="w-3.5 h-3.5" />
                          <span>Known Living Partners</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {partners.map((p) => (
                            <span
                              key={p.id}
                              className="text-xs px-2 py-1 rounded-md border border-[#D9A962]/20 bg-[#231F1B] text-[#EFE6D5]"
                            >
                              #{p.id + 1} {p.name}{' '}
                              <span style={{ color: ROLES[p.role].accentHex }}>
                                ({ROLES[p.role].name})
                              </span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {human.copHistory.length > 0 && (
                      <div className="pt-2 border-t border-[#D9A962]/12 space-y-1.5">
                        <div className="text-[11px] font-semibold text-[#6BA3BE]">
                          Investigation Ledger
                        </div>
                        <div className="space-y-1">
                          {human.copHistory.map((item, idx) => (
                            <div
                              key={`${item.night}-${item.targetId}-${idx}`}
                              className="text-xs flex items-center justify-between px-2.5 py-1 rounded bg-[#15120F] border border-[#D9A962]/12"
                            >
                              <span className="text-[#EFE6D5]">
                                Night {item.night}: #{item.targetId + 1} {item.targetName}
                              </span>
                              <span
                                className={`font-mono font-semibold ${
                                  item.suspicious ? 'text-[#E06C6C]' : 'text-[#6EC28B]'
                                }`}
                              >
                                {item.suspicious ? 'Suspicious' : 'Clear'}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {effectiveTab === 'log' && (
                  <div className="rounded-xl border border-[#D9A962]/20 bg-[#15120F] p-3 space-y-2 max-h-[50vh] overflow-y-auto">
                    {game.logs.length === 0 ? (
                      <div className="text-xs text-[#A89B87] text-center py-6">No entries yet.</div>
                    ) : (
                      [...game.logs].reverse().map((entry) => {
                        const tone =
                          entry.kind === 'death'
                            ? 'border-[#C94A4A]/35 bg-[#241615] text-[#F3C8C5]'
                            : entry.kind === 'save'
                              ? 'border-[#5B9A72]/35 bg-[#152119] text-[#BFE6CC]'
                              : entry.kind === 'private'
                                ? 'border-[#D99B38]/35 bg-[#231C14] text-[#F5DFB8]'
                                : entry.kind === 'verdict' || entry.kind === 'dawn'
                                  ? 'border-[#D9A962]/30 bg-[#1F1B16] text-[#EFE6D5]'
                                  : 'border-[#D9A962]/14 bg-[#1A1713] text-[#D7CCB8]';
                        return (
                          <div
                            key={entry.id}
                            className={`rounded-lg border px-3 py-2 text-xs space-y-0.5 ${tone}`}
                          >
                            <div className="flex items-center justify-between text-[10px] font-mono opacity-75">
                              <span>
                                R{entry.round} · {entry.phase.replace('_', ' ')}
                              </span>
                              {entry.speakerName && <span>{entry.speakerName}</span>}
                            </div>
                            <div className="leading-snug">{entry.text}</div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}

                {effectiveTab === 'comms' && canComms && (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#D9A962]/20 bg-[#15120F] p-3 space-y-1.5">
                      <div className="text-[11px] font-semibold text-[#D99B38]">
                        Teammate Plans Tonight
                      </div>
                      {partners.map((p) => (
                        <div
                          key={p.id}
                          className="text-xs flex items-center justify-between gap-2 text-[#EFE6D5]"
                        >
                          <span className="truncate">
                            #{p.id + 1} {p.name}{' '}
                            <span style={{ color: ROLES[p.role].accentHex }}>
                              ({ROLES[p.role].name})
                            </span>
                          </span>
                          <span className="font-mono text-[11px] text-[#CFC3AE] shrink-0">
                            {describeNightAction(game.botNightActions[p.id], game.seats, p.role)}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-[#D9A962]/20 bg-[#15120F] p-3 space-y-2 max-h-40 overflow-y-auto">
                      {game.nightWhispers.length === 0 ? (
                        <div className="text-xs text-[#A89B87]">No whispers yet tonight.</div>
                      ) : (
                        game.nightWhispers.map((w) => (
                          <div key={w.id} className="text-xs leading-snug">
                            <span className="font-semibold text-[#D99B38]">{w.speakerName}: </span>
                            <span className="text-[#EFE6D5]/95">{w.text}</span>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          noirAudio.playClick();
                          setGame((prev) =>
                            prev ? sendNightWhisper(prev, 'ask_should_act') : prev,
                          );
                        }}
                        className="rounded-lg border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-2.5 py-2 text-xs font-medium transition-colors"
                      >
                        Ask: Should we act?
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          noirAudio.playClick();
                          setGame((prev) => (prev ? sendNightWhisper(prev, 'tell_go') : prev));
                        }}
                        className="rounded-lg border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-2.5 py-2 text-xs font-medium transition-colors"
                      >
                        Order: Go ahead
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          noirAudio.playClick();
                          setGame((prev) => (prev ? sendNightWhisper(prev, 'tell_hold') : prev));
                        }}
                        className="rounded-lg border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-2.5 py-2 text-xs font-medium transition-colors"
                      >
                        Order: Hold back
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          noirAudio.playClick();
                          setGame((prev) =>
                            prev ? sendNightWhisper(prev, 'split_targets') : prev,
                          );
                        }}
                        className="rounded-lg border border-[#D9A962]/25 bg-[#201C18] hover:border-[#D99B38] text-[#EFE6D5] px-2.5 py-2 text-xs font-medium transition-colors"
                      >
                        Split Targets
                      </button>
                      {isFireClan(human.role) && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              noirAudio.playClick();
                              setGame((prev) =>
                                prev ? sendNightWhisper(prev, 'burner_ignite') : prev,
                              );
                            }}
                            className="rounded-lg border border-[#E07A38]/40 bg-[#261B14] hover:border-[#E07A38] text-[#F7B277] px-2.5 py-2 text-xs font-medium transition-colors"
                          >
                            Tell Burner: Ignite
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              noirAudio.playClick();
                              setGame((prev) =>
                                prev ? sendNightWhisper(prev, 'burner_spray_only') : prev,
                              );
                            }}
                            className="rounded-lg border border-[#4CA6A8]/40 bg-[#152425] hover:border-[#4CA6A8] text-[#87D6D8] px-2.5 py-2 text-xs font-medium transition-colors"
                          >
                            Tell Burner: Spray Only
                          </button>
                        </>
                      )}
                    </div>

                    {whisperTargets.length > 0 && (
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Whisper Target"
                          value={activeWhisperTargetId}
                          onChange={(e) => setWhisperTargetId(Number(e.target.value))}
                          className="flex-1 rounded-lg border border-[#D9A962]/25 bg-[#201C18] text-xs text-[#EFE6D5] px-2.5 py-2 focus:outline-none focus:border-[#D99B38]"
                        >
                          {whisperTargets.map((t) => (
                            <option key={t.id} value={t.id}>
                              #{t.id + 1} {t.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            noirAudio.playClick();
                            setGame((prev) =>
                              prev
                                ? sendNightWhisper(prev, 'suggest_target', activeWhisperTargetId)
                                : prev,
                            );
                          }}
                          className="rounded-lg bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] text-xs font-semibold px-3 py-2 inline-flex items-center gap-1.5 shrink-0 transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Suggest Target</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="text-center text-[11px] font-mono text-[#A89B87] pt-2 border-t border-[#D9A962]/12 shrink-0">
                Press P to resume or open menu anytime
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

export default App;
