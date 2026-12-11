import React, { useState } from 'react';
import { BookOpen, LampDesk, Play, SlidersHorizontal } from 'lucide-react';
import { LAMP_IMAGE_URI } from '../assets/lampImage';
import { noirAudio } from '../audio/noirAudio';
import { ROLE_ORDER } from '../data/roles';

interface StartScreenProps {
  playerCount: number;
  onQuickStart: () => void;
  onCustomize: () => void;
  onOpenGuide: () => void;
}

export const StartScreen: React.FC<StartScreenProps> = ({
  playerCount,
  onQuickStart,
  onCustomize,
  onOpenGuide,
}) => {
  const [imgError, setImgError] = useState(false);

  return (
    <section className="rounded-2xl border border-[#D9A962]/22 bg-[#171411] overflow-hidden shadow-[0_28px_70px_rgba(0,0,0,0.72)]">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-6 relative min-h-[240px] sm:min-h-[320px] lg:min-h-[420px] bg-[#12100E] overflow-hidden border-b lg:border-b-0 lg:border-r border-[#D9A962]/18">
          {imgError ? (
            <div className="w-full h-full flex items-center justify-center bg-[#15120F]">
              <LampDesk className="w-12 h-12 text-[#D99B38]/60" />
            </div>
          ) : (
            <img
              src={LAMP_IMAGE_URI}
              alt="Noir detective desk lamp and case file"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover object-center opacity-90"
            />
          )}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#171411] via-transparent to-black/25 lg:bg-gradient-to-r lg:from-transparent lg:via-transparent lg:to-[#171411]"
          />
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="text-xs font-mono tracking-widest uppercase text-[#D99B38]">
              Case File #731 · Noir Social Deduction
            </div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#EFE6D5] leading-tight">
              Midnight Dossier
            </h1>
            <p className="text-sm sm:text-base text-[#B7AA96] leading-relaxed max-w-lg">
              Take your seat around the midnight felt table. Watch every player&apos;s body
              language, piece together overnight clues, and unmask the Syndicate and Fire Clan before
              dawn claims the room.
            </p>

            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <div className="rounded-xl border border-[#D9A962]/16 bg-[#1C1814] p-3">
                <div className="font-mono text-base font-bold text-[#D99B38]">4–24</div>
                <div className="text-[11px] text-[#A89B87] mt-0.5">Players</div>
              </div>
              <div className="rounded-xl border border-[#D9A962]/16 bg-[#1C1814] p-3">
                <div className="font-mono text-base font-bold text-[#EFE6D5]">
                  {ROLE_ORDER.length}
                </div>
                <div className="text-[11px] text-[#A89B87] mt-0.5">Unique Roles</div>
              </div>
              <div className="rounded-xl border border-[#D9A962]/16 bg-[#1C1814] p-3">
                <div className="font-mono text-base font-bold text-[#E07A38]">Live</div>
                <div className="text-[11px] text-[#A89B87] mt-0.5">Death Tells</div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#D9A962]/14">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <button
                type="button"
                data-testid="start-quick-match"
                onClick={() => {
                  noirAudio.playNightFall();
                  onQuickStart();
                }}
                className="flex-1 px-6 py-3.5 rounded-xl bg-[#D99B38] hover:bg-[#E5AA4A] text-[#12100E] font-semibold text-sm inline-flex items-center justify-center gap-2 shadow-[0_10px_24px_rgba(217,155,56,0.22)] transition-colors"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Play Quick Match ({playerCount} Seats)</span>
              </button>
              <button
                type="button"
                data-testid="start-customize"
                onClick={() => {
                  noirAudio.playClick();
                  onCustomize();
                }}
                className="px-5 py-3.5 rounded-xl border border-[#D9A962]/30 bg-[#221D18] hover:border-[#D99B38] text-[#EFE6D5] font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#D99B38]" />
                <span>Customize Setup</span>
              </button>
            </div>
            <div className="flex items-center justify-between text-xs text-[#A89B87]">
              <span>Single-player vs smart noir bots</span>
              <button
                type="button"
                onClick={() => {
                  noirAudio.playClick();
                  onOpenGuide();
                }}
                className="inline-flex items-center gap-1.5 text-[#D99B38] hover:text-[#E5AA4A] font-medium"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Read Role Guide</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
