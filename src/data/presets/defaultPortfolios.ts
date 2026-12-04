/**
 * Default Portfolios
 * The portfolios every new visitor starts with, built from the drawing presets
 * so fixes to a preset reach them.
 */

import { Bottle } from '@/types';
import { buildMyerstownBottles } from './myerstownStock';
import { buildPainCardioBottles } from './painCardio';
import { buildWestMercuryBottles } from './westMercury';
import { buildAfrinBottle } from './afrin';
import { buildAsteproBottles } from './astepro';
import { buildAmapharmPetBottles } from './amapharmPet';
import { buildPharmaceuticalBottles } from './pharmaceutical';

export interface DefaultPortfolio {
  name: string;
  description: string;
  build: () => Bottle[];
}

/** Preset bottles by name, in the order given; a missing name is a typo in this file. */
function pick(bottles: Bottle[], names: string[]): Bottle[] {
  return names.map((name) => {
    const bottle = bottles.find((b) => b.name === name);
    if (!bottle) throw new Error(`Default portfolio bottle "${name}" is not in the presets`);
    return bottle;
  });
}

export const DEFAULT_PORTFOLIOS: DefaultPortfolio[] = [
  {
    name: 'Myerstown Stock HDPE Bottles',
    description: '',
    build: buildMyerstownBottles,
  },
  {
    name: 'Pain & Cardio Custom Bottles & Closures',
    description: 'Amapharm',
    build: () =>
      pick(
        [...buildWestMercuryBottles(), ...buildPainCardioBottles()],
        ['38 mL Iconic', '58 mL Iconic', '86.5 mL Oval', '111 mL Iconic', '118 mL Oval', '232.5 mL Oval']
      ),
  },
  {
    name: 'Amapharm Stock PET Bottles (DE & PA)',
    description: '',
    build: buildAmapharmPetBottles,
  },
  {
    name: 'Nasal Spray - Bottle Portfolio',
    description: '',
    build: () =>
      pick([...buildAsteproBottles(), buildAfrinBottle()], ['15 mL Astepro', '23 mL Afrin', '34.5 mL Astepro']),
  },
  {
    name: 'Pharmaceutical Bottles',
    description: '',
    build: buildPharmaceuticalBottles,
  },
];
