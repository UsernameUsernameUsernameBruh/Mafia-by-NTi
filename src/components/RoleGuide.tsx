import React from 'react';
import { ROLES, ROLE_ORDER } from '../data/roles';
import { RoleIcon } from './RoleIcon';

interface RoleGuideProps {
  onBack: () => void;
}

export const RoleGuide: React.FC<RoleGuideProps> = ({ onBack }) => {
  return (
    <section className="rounded-xl border border-[#D9A962]/20 bg-[#1A1714] p-6 sm:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#D9A962]/12">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#EFE6D5]">
            Role Dossier &amp; Night Order
          </h1>
          <p className="text-sm text-[#A89B87] mt-1">
            All {ROLE_ORDER.length} roles available at the Midnight Dossier table and how
            conflicts resolve before dawn.
          </p>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="px-4 py-2 rounded-lg border border-[#D9A962]/25 bg-[#231F1B] text-xs font-semibold text-[#EFE6D5] hover:border-[#D99B38] transition-colors whitespace-nowrap"
        >
          Back to Table
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ROLE_ORDER.map((roleId) => {
          const def = ROLES[roleId];
          return (
            <div
              key={roleId}
              className="rounded-lg border border-[#D9A962]/14 bg-[#231F1B] p-4 space-y-2"
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RoleIcon
                    role={roleId}
                    className="w-4 h-4 shrink-0"
                    style={{ color: def.accentHex }}
                  />
                  <h2 className="font-display text-xl font-semibold text-[#EFE6D5]">
                    {def.name}
                  </h2>
                </div>
                <span className="text-xs font-medium" style={{ color: def.accentHex }}>
                  {def.badgeText}
                </span>
              </div>
              <p className="text-xs text-[#A89B87] leading-relaxed">{def.summary}</p>
              <div className="text-xs text-[#EFE6D5]/85 pt-1">
                <span className="text-[#D99B38] font-medium">Win Condition: </span>
                {def.winCondition}
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-[#D9A962]/14 bg-[#231F1B] p-4 space-y-2">
        <h3 className="font-display text-lg font-semibold text-[#EFE6D5]">
          Night Resolution Priority
        </h3>
        <p className="text-xs text-[#A89B87] leading-relaxed">
          1. Same-role partners, the Syndicate (Mafia, Cleaner, Daredevil, and allied Reviver), and
          the Fire Clan (Burner, Fire Goose, Soaker) see each other and coordinate via Night Comms—except
          Gambler, who stays completely blind to everyone&apos;s role even after drawing another card.
          2. Siren (1 target) and Hacker (up to 2 targets) disable chosen targets&apos; night abilities
          until dawn. 3. Doc guards against Mafia, Daredevil roulette, and Murder strikes, while
          Reviver can spend 3 coins to revive a dead seat. 4. Mafia, Daredevil (8% self / 20% target
          Russian roulette loop), and Murder resolve strikes, then Cleaner hides 1 dead body for 1
          day. 5. Burner Spray, Fire Goose random gamble spray, and Soaker Spray run first; Soaker
          Wipe then cleans gasoline off chosen targets (saving allies) and stores +1 gas BEFORE Burner
          Ignite burns everyone still sprayed; finally Cop checks resolve.
        </p>
      </div>
    </section>
  );
};
