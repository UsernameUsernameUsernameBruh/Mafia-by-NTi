import type { Difficulty, PlayerDialogueAction, RoleDefinition, RoleId } from '../types/game';

export const BOT_NAMES: string[] = [
  'Arthur Vance',
  'Clara Sterling',
  'Julian Mercer',
  'Evelyn Cross',
  'Victor Moretti',
  'Nadia Thorne',
  'Samuel Briggs',
  'Helena Ward',
  'Marcus Hale',
  'Iris Caldwell',
  'Desmond Rook',
  'Lydia Quinn',
  'Gideon Shaw',
  'Beatrice Knox',
  'Roman Bell',
  'Vera Holloway',
  'Lincoln Marsh',
  'Sylvia Crane',
  'Dorian Locke',
  'Margot Wells',
  'Lucian Cole',
  'Celeste Harper',
  'Fletcher Reed',
  'Corinne Blake',
];

export const ROLE_ORDER: RoleId[] = [
  'city_guy',
  'cop',
  'doc',
  'siren',
  'hacker',
  'gambler',
  'mafia',
  'cleaner',
  'daredevil',
  'jester',
  'burner',
  'fire_goose',
  'soaker',
  'murder',
  'reviver',
];

export const ROLES: Record<RoleId, RoleDefinition> = {
  city_guy: {
    id: 'city_guy',
    name: 'City Guy',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      'An ordinary resident caught in the crossfire. Has no night power—relies on reading the room and voting out threats.',
    nightActionLabel: null,
    winCondition: 'Eliminate all Mafia killers, the Murderer, and Burners.',
    accentHex: '#A89B87',
    badgeText: 'Town · Citizen',
  },
  cop: {
    id: 'cop',
    name: 'Cop',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      'Investigates one player each night to learn whether they look Suspicious (Syndicate, Fire Clan, or Murder) or Clear.',
    nightActionLabel: 'Investigate Seat',
    winCondition: 'Identify and vote out every threat to Town.',
    accentHex: '#6BA3BE',
    badgeText: 'Town · Investigator',
  },
  doc: {
    id: 'doc',
    name: 'Doc',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      'Guards one player (including yourself) each night to block lethal strikes from Mafia, Daredevil roulette, or Murder.',
    nightActionLabel: 'Protect Seat',
    winCondition: 'Keep key Town allies breathing until all threats are eliminated.',
    accentHex: '#5B9A72',
    badgeText: 'Town · Protector',
  },
  siren: {
    id: 'siren',
    name: 'Siren',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      "Charms and distracts one chosen player each night, canceling that seat's night ability before it can trigger.",
    nightActionLabel: 'Distract / Roleblock',
    winCondition: 'Disrupt enemy killers and secure a Town majority.',
    accentHex: '#C7859C',
    badgeText: 'Town · Roleblocker',
  },
  hacker: {
    id: 'hacker',
    name: 'Hacker',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      "Jams the table's comms—picks up to two players each night to disable their night abilities until dawn.",
    nightActionLabel: 'Hack Up to 2 Seats',
    winCondition: 'Shut down rival killers and help Town reclaim the table.',
    accentHex: '#5EA89C',
    badgeText: 'Town · Jammer',
  },
  gambler: {
    id: 'gambler',
    name: 'Gambler',
    faction: 'TOWN',
    factionLabel: 'Town',
    summary:
      'A Citizen wildcard. Each night, skip or gamble to draw a random role for that night and execute its ability if technically possible—even lethal moves—completely blind to everyone else’s role.',
    nightActionLabel: 'Gamble Random Role',
    winCondition: 'Remain on the Town side and eliminate all rival threats.',
    accentHex: '#E5B94C',
    badgeText: 'Town · Blind Wildcard',
  },
  mafia: {
    id: 'mafia',
    name: 'Mafia',
    faction: 'MAFIA',
    factionLabel: 'Syndicate',
    summary:
      'Knows Syndicate partners (Mafia, Cleaner, Daredevil, and allied Reviver) and eliminates one non-Syndicate player each night.',
    nightActionLabel: 'Syndicate Hit',
    winCondition: 'Eliminate rivals until the Syndicate equals or outnumbers the rest of the table.',
    accentHex: '#C94A4A',
    badgeText: 'Mafia · Syndicate',
  },
  cleaner: {
    id: 'cleaner',
    name: 'Cleaner',
    faction: 'MAFIA',
    factionLabel: 'Syndicate',
    summary:
      "Syndicate operative who acts last after all strikes and fires resolve to hide 1 dead player's death & role for 1 day (can re-clean). If all Mafia and Daredevils fall, inherits the Syndicate Hit as Last Mafia.",
    nightActionLabel: 'Hide Body (1 Day)',
    winCondition: 'Conceal casualties and carry the Syndicate to majority control.',
    accentHex: '#9E4B63',
    badgeText: 'Mafia · Cleaner',
  },
  daredevil: {
    id: 'daredevil',
    name: 'Daredevil',
    faction: 'MAFIA',
    factionLabel: 'Syndicate',
    summary:
      'Works for the Syndicate. Picks a target to play Russian roulette: 8% chance of hitting himself and 20% of hitting his enemy per shot, keeping shooting until 1 player dies (never both together).',
    nightActionLabel: 'Russian Roulette',
    winCondition: 'Win alongside Mafia, Cleaner, and allied Revivers.',
    accentHex: '#E05252',
    badgeText: 'Mafia · Daredevil',
  },
  jester: {
    id: 'jester',
    name: 'Jester',
    faction: 'JESTER',
    factionLabel: 'Wildcard',
    summary:
      'A chaotic opportunist with no night action who wants the table to vote them out during the day.',
    nightActionLabel: null,
    winCondition: 'Get voted out during a Day Trial Vote to steal an instant solo victory.',
    accentHex: '#D4A853',
    badgeText: 'Neutral · Jester',
  },
  burner: {
    id: 'burner',
    name: 'Burner',
    faction: 'BURNER',
    factionLabel: 'Fire Clan',
    summary:
      'Member of the Fire Clan alongside Fire Goose and Soaker. Spends each night spraying one player with gasoline or igniting to burn every sprayed seat at once.',
    nightActionLabel: 'Spray Gas or Ignite',
    winCondition: 'Outlast Town, Syndicate, and Murder so the Fire Clan owns the night.',
    accentHex: '#E07A38',
    badgeText: 'Fire Clan · Arsonist',
  },
  fire_goose: {
    id: 'fire_goose',
    name: 'Fire Goose',
    faction: 'BURNER',
    factionLabel: 'Fire Clan',
    summary:
      'Reckless Fire Clan accomplice who coordinates with Burners and Soakers. Each night may skip or gamble to spray a completely random non-sprayed player alive—even himself or teammates.',
    nightActionLabel: 'Gamble Gas Spray',
    winCondition: 'Survive and outlast Town, Syndicate, and Murder alongside the Fire Clan.',
    accentHex: '#F28C38',
    badgeText: 'Fire Clan · Loose Spark',
  },
  soaker: {
    id: 'soaker',
    name: 'Soaker',
    faction: 'BURNER',
    factionLabel: 'Fire Clan',
    summary:
      'Fire Clan specialist who acts right after Burners & Fire Goose spray (and before ignition) to wipe gasoline off sprayed allies—saving himself, Burners, or Fire Goose—and stores that gas to spray enemies later.',
    nightActionLabel: 'Wipe / Spray Gas',
    winCondition: 'Protect Fire Clan allies from burning and outlast all rival factions.',
    accentHex: '#4CA6A8',
    badgeText: 'Fire Clan · Solvent',
  },
  murder: {
    id: 'murder',
    name: 'Murder',
    faction: 'MURDER',
    factionLabel: 'Lone Killer',
    summary: 'An independent predator who can strike and kill any single player every night.',
    nightActionLabel: 'Lethal Strike',
    winCondition: 'Eliminate all other factions until standing alone.',
    accentHex: '#B83B5E',
    badgeText: 'Neutral · Serial Killer',
  },
  reviver: {
    id: 'reviver',
    name: 'Reviver',
    faction: 'REVIVER',
    factionLabel: 'Necromancer',
    summary:
      'Collects 1 coin whenever any player dies and can spend 3 coins at night to revive a dead seat. May build a secret alliance with Mafia.',
    nightActionLabel: 'Revive (3 Coins) / Ally',
    winCondition: 'Survive to the end, or seal an alliance with Mafia and win with the Syndicate.',
    accentHex: '#C9A24D',
    badgeText: 'Neutral · Reviver',
  },
};

export const DIFFICULTY_OPTIONS: { id: Difficulty; label: string; note: string }[] = [
  { id: 'easy', label: 'Easy', note: 'Impulsive picks & short memory' },
  { id: 'normal', label: 'Normal', note: 'Tracks claims & vote heat' },
  { id: 'hard', label: 'Hard', note: 'Bluffs, vote memory & Jester caution' },
];

export type DialogueTemplateKey =
  | 'morning_calm'
  | 'morning_death'
  | 'morning_burn'
  | 'cop_guilty'
  | 'cop_clear'
  | 'accuse'
  | 'press_quiet'
  | 'defend'
  | 'agree'
  | 'jester_bait'
  | 'roleblock_note'
  | 'vote_kick'
  | 'vote_abstain'
  | 'last_words';

export const DIALOGUE_TEMPLATES: Record<DialogueTemplateKey, string[]> = {
  morning_calm: [
    'Quiet night on the pavement. Either the Doc earned their pay or the killers lost their nerve.',
    'Nobody dropped before sunrise. Stay sharp—someone here is still holding matches or a blade.',
    'An empty morgue sheet this morning. Do not let a calm dawn fool you.',
  ],
  morning_death: [
    'Poor {target} never made it past three in the morning. Look closely at who kept quiet yesterday.',
    '{target} is cold on the floor. Somebody at this table slipped out after midnight.',
    'We lost {target}. The syndicate or that lone killer is getting bolder.',
  ],
  morning_burn: [
    'The smell of kerosene is everywhere—{count} seats went up in smoke last night. We have a Fire Clan loose.',
    'Half the block burned down before dawn. If you felt gas on your coat yesterday, speak up now.',
    'Ash and cinders. Whoever is carrying the jerrycan needs to swing today.',
  ],
  cop_guilty: [
    'Listen up: I tailed {target} last night. My badge says they are dirty—Mafia or a killer.',
    'I ran a check on {target} after midnight. They came back red. Put them on the stand.',
    'No guessing needed. I inspected {target} and their alibi does not exist. Vote {target}.',
  ],
  cop_clear: [
    'For what it is worth, I checked {target} last night and they came back clean.',
    'Take {target} off the hook—my midnight check cleared them.',
    'I looked into {target}. Clean record, no powder on their hands.',
  ],
  accuse: [
    'I do not buy {target}’s act. Watch how fast they pivot when someone asks a real question.',
    'My money is on {target}. Too many convenient silences and crooked votes.',
    'Look at {target}’s face under the lamp. Something is off—I say we test them on the block.',
    '{target} has been steering heat everywhere except themselves. Put {target} up for a vote.',
  ],
  press_quiet: [
    '{target} has barely muttered a word all morning. Quiet folks stay alive too long in this town.',
    'Care to explain where you were last night, {target}? Silence looks mighty guilty from here.',
    'Hey, {target}—stop hiding behind your coffee cup and give us a name.',
  ],
  defend: [
    'Hold on. You are pointing at the wrong coat—I am trying to keep this town breathing.',
    'Check the vote sheet before you rail me. Whoever pushed my name is buying time for the real killer.',
    'If you kick me off today, you hand the night straight to the syndicate.',
    'Easy to blame me when you have zero proof. Look at who started this stampede.',
  ],
  agree: [
    'I saw the same tell. Putting pressure on {target} is our sharpest play today.',
    'Count me in against {target}. The timeline lines up.',
    'Agreed—{target} has been dodging straight answers since dawn.',
  ],
  jester_bait: [
    'Oh, sure, blame me if it makes you sleep better. Maybe I was out walking, maybe I was not.',
    'Everybody here talks like a saint. Honestly, you should probably just kick me off and see what happens.',
    'Funny how nobody asks the right questions. Go ahead, put my name on the chalkboard.',
  ],
  roleblock_note: [
    'Someone kept me busy all night—my plans got shut down completely before midnight.',
    'I had work to do last night, and somebody locked my door from the outside. Careful who visited me.',
  ],
  vote_kick: [
    'My mark goes down for {target}. Time to find out what they are hiding.',
    'Sorry, {target}—your story has too many holes. Voting to kick.',
    'I am putting {target} on the line.',
  ],
  vote_abstain: [
    'Not enough ink on the page yet. I am passing this vote.',
    'I will not hang someone on guesswork. Abstaining.',
  ],
  last_words: [
    'You just made a fatal mistake. Watch who smiles when the lights go out.',
    'Mark my words—check the ones who led the charge against me.',
    'Well played, detective. Hope the town survives what comes tonight.',
  ],
};

export function formatDialogue(
  key: DialogueTemplateKey,
  params?: { target?: string; count?: number },
): string {
  const pool = DIALOGUE_TEMPLATES[key];
  return pool[Math.floor(Math.random() * pool.length)]
    .replace(/\{target\}/g, params?.target ?? 'someone')
    .replace(/\{count\}/g, String(params?.count ?? 2));
}

export interface PlayerDialogueOption {
  action: PlayerDialogueAction;
  label: string;
  requiresTarget: boolean;
  buildText: (targetName: string) => string;
}

export const PLAYER_DIALOGUES: PlayerDialogueOption[] = [
  {
    action: 'accuse',
    label: 'Accuse Suspect',
    requiresTarget: true,
    buildText: (targetName) =>
      `I have been watching ${targetName}. Their story does not hold up—we should vote ${targetName} off today.`,
  },
  {
    action: 'press',
    label: 'Press Quiet Seat',
    requiresTarget: true,
    buildText: (targetName) =>
      `${targetName} has stayed awfully quiet while people turn up dead. Where were you last night?`,
  },
  {
    action: 'claim_guilty',
    label: 'Claim Cop: Guilty',
    requiresTarget: true,
    buildText: (targetName) =>
      `Listen up: I am the Cop, and ${targetName} came back suspicious on my midnight check. Lock them up.`,
  },
  {
    action: 'claim_clear',
    label: 'Claim Cop: Clear',
    requiresTarget: true,
    buildText: (targetName) =>
      `I checked ${targetName} last night—my notes say they are clean. Look elsewhere.`,
  },
  {
    action: 'backup',
    label: 'Back Accusation',
    requiresTarget: true,
    buildText: (targetName) =>
      `I am backing the case against ${targetName}. Too many coincidences point straight to their chair.`,
  },
  {
    action: 'claim_honest',
    label: 'Declare Town',
    requiresTarget: false,
    buildText: () =>
      'I am just a City Guy trying to make it to sunrise. Stop wasting time on me and watch the killers.',
  },
  {
    action: 'defend',
    label: 'Defend Yourself',
    requiresTarget: false,
    buildText: () =>
      'You are barking up the wrong tree. Look closely at who is rushing to push suspicion onto me.',
  },
  {
    action: 'silent',
    label: 'Stay Quiet & Pass',
    requiresTarget: false,
    buildText: () => 'I am keeping my cards close for now. Let us hear the rest of the room.',
  },
];

export function defaultRoleCounts(playerCount: number): Record<RoleId, number> {
  const counts: Record<RoleId, number> = {
    city_guy: 0,
    cop: playerCount >= 18 ? 2 : 1,
    doc: playerCount >= 18 ? 2 : 1,
    siren: playerCount >= 7 ? 1 : 0,
    hacker: playerCount >= 11 ? 1 : 0,
    gambler: playerCount >= 8 ? 1 : 0,
    mafia: playerCount >= 18 ? 3 : playerCount >= 7 ? 2 : 1,
    cleaner: playerCount >= 10 ? 1 : 0,
    daredevil: playerCount >= 12 ? 1 : 0,
    jester: playerCount >= 6 ? 1 : 0,
    burner: playerCount >= 8 ? 1 : 0,
    fire_goose: playerCount >= 10 ? 1 : 0,
    soaker: playerCount >= 10 ? 1 : 0,
    murder: playerCount >= 9 ? 1 : 0,
    reviver: playerCount >= 11 ? 1 : 0,
  };
  const used = ROLE_ORDER.reduce((acc, role) => acc + counts[role], 0);
  counts.city_guy = Math.max(0, playerCount - used);
  return counts;
}
