/**
 * Pharmaceutical Portfolio drawing bottles.
 */

import { Bottle, ClosureDrawing } from '@/types';
import { BottleDrawingSpec, INCH } from '@/services/drawingProfile';
import { StockBottleSpec, buildStockBottles } from '@/data/presets/myerstownStock';

/**
 * 38mm-400 Ultra-Loc outer CM-8609 (4.1 g) over Argus-Loc inner MJ-0425
 * (3.5 g), rev C 2/23/2018. Outer OD at line "X" over the decoration and at the
 * skirt bottom; skirt depth is the inner "H".
 */
const CLOSURE_ULTRA_LOC_38: ClosureDrawing = {
  source: '38mm-400 Ultra-Loc outer CM-8609 + Argus-Loc inner MJ-0425, rev C (PP, 4.1 g + 3.5 g)',
  topDiameter: 1.718 * INCH,
  bottomDiameter: 1.739 * INCH,
  height: 0.644 * INCH,
  bottomBandHeight: 0,
  ribCount: 180,
  ribDepth: 0.006 * INCH,
  skirtDepth: 0.393 * INCH,
  material: 'PP',
};

/**
 * Bayer HealthCare AG drawing 17478, 90cc square wide mouth packer, L38 SP400
 * finish (1 turn of thread, 6 TPI). Min wall .021 in.
 */
const DRAWING_90_SQUARE: BottleDrawingSpec = {
  source: 'Bayer HealthCare drawing 17478, 90cc square wide mouth packer, L38 SP400',
  bodyDiameter: 1.703 * INCH, // across flats; 2.150 across corners
  squareCorner: 0.312 * INCH,
  height: 2.6 * INCH,
  baseRadius: 0.218 * INCH,
  shoulderRadius: 0.18 * INCH,
  squareShoulderCornerStart: 1.73 * INCH,
  // Neck OD under the bead not dimensioned: taken at E
  neckDiameter: 1.37 * INCH,
  // Top of the shoulder at 2.050 = 2.600 − H .403 − bead .078 − collar
  neckCollarHeight: 0.069 * INCH,
  beadDiameter: 1.475 * INCH,
  beadHeight: 0.078 * INCH,
  finishHeight: 0.403 * INCH,
  threadDiameter: 1.464 * INCH,
  rootDiameter: 1.37 * INCH,
  boreDiameter: 1.245 * INCH,
  threadStart: 0.043 * INCH,
  lipRadius: 0.031 * INCH,
  threadPitch: INCH / 6,
  threadTurns: 1,
  labelPanel: { fromBase: 0.218 * INCH, height: 1.63 * INCH },
  // .078 ± .047 push-up; dome diameter not dimensioned
  pushUp: { depth: 0.078 * INCH, diameter: 1.2 * INCH },
};

export const PHARMACEUTICAL_BOTTLES: StockBottleSpec[] = [
  {
    name: '90 cc Square Packer',
    capacity: 90,
    plasticWeight: 11,
    diameter: 1.703 * INCH,
    height: 2.6 * INCH,
    neckFinish: 'L38-SP400',
    drawing: DRAWING_90_SQUARE,
    closure: CLOSURE_ULTRA_LOC_38,
    capStyle: 'child-resistant',
  },
];

export function buildPharmaceuticalBottles(template?: Partial<Bottle>): Bottle[] {
  return buildStockBottles(PHARMACEUTICAL_BOTTLES, 'pharmaceutical', template);
}
