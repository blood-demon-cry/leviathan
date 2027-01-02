// Tingkatan Nano Machine versi novel + Mortal. Ambang dan gain Qi buatan Leviathan.
export const RANKS = [
  { min: 0, name: 'Mortal', qi: 'No Qi', gain: 10 },
  { min: 100, name: 'Third-Rate', qi: 'Internal Qi', gain: 12 },
  { min: 300, name: 'Second-Rate', qi: 'Internal Energy', gain: 15 },
  { min: 900, name: 'First-Rate', qi: 'Shaping Qi', gain: 20 },
  { min: 2400, name: 'Master', qi: 'Infused Qi', gain: 30 },
  { min: 6000, name: 'Super Master', qi: 'Weapon Qi', gain: 40 },
  { min: 14000, name: 'Superior Master', qi: 'Qi Telekinesis', gain: 55 },
  { min: 30500, name: 'Supreme Master', qi: 'Air Sword Qi', gain: 75 },
  { min: 60500, name: 'Divine Master', qi: 'Invisible Sword Qi', gain: 100 },
  { min: 110500, name: 'Heavenly Master', qi: 'Heart Sword Qi', gain: 130 },
  { min: 201500, name: 'Void Master', qi: 'Space Sword Qi', gain: 170 },
  { min: 354500, name: 'Willful Master', qi: 'Will Qi', gain: 220 },
];
export const rankOf = (qi: number) => [...RANKS].reverse().find((r) => qi >= r.min) ?? RANKS[0];
export const FRAMES: Record<string, string> = {
  none: 'Polos',
  demonic: 'Demonic Sect',
  alliance: 'Murim Alliance',
  huashan: 'Mount Hua',
  wudang: 'Wudang',
  shaolin: 'Shaolin',
  tang: 'Tang Clan',
  namgung: 'Namgung Clan',
  blood: 'Blood Cult',
  heavenly: 'Heavenly Demon', // khusus admin
};
export interface Row {
  id: string; username: string; display_name: string | null;
  avatar_url: string | null; frame: string; qi: number; peringkat: number;
}
