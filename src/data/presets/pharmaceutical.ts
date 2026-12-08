/**
 * Pharmaceutical Portfolio drawing bottles.
 */

import { Bottle, BottleModel, ClosureDrawing } from '@/types';
import { BottleDrawingSpec, INCH } from '@/services/drawingProfile';
import { StockBottleSpec, buildStockBottles } from '@/data/presets/myerstownStock';
import { VolumeCalculator } from '@/services/volumeCalculator';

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
 * 28mm-400 Ultra-Loc outer CM-8447 (2.9 g) over inner MJ-0423 (2.5 g), rev D
 * 3/28/2018, for 28-400 SPI plastic and GPI glass finishes. Outer OD at line
 * "X" over the decoration and at the skirt bottom; skirt depth is "H". 140
 * grooves .006 deep; push-and-turn instructions printed on the top.
 */
const CLOSURE_ULTRA_LOC_28: ClosureDrawing = {
  source: '28mm-400 Ultra-Loc outer CM-8447 + inner MJ-0423, rev D (PP, 2.9 g + 2.5 g)',
  topDiameter: 1.319 * INCH,
  bottomDiameter: 1.366 * INCH,
  height: 0.644 * INCH,
  bottomBandHeight: 0,
  ribCount: 140,
  ribDepth: 0.006 * INCH,
  skirtDepth: 0.394 * INCH,
  topPictorial: 'push-and-turn',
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

/**
 * Bayer drawing 11991, 45 cc square bottle, new supplier drawing 2017-06-20,
 * 28-400 finish (section A-A). The second front view is across the corners:
 * 46.10 there with 35.71 across flats gives the R5.3 plan corner. Min wall .79.
 */
const DRAWING_45_SQUARE: BottleDrawingSpec = {
  source: 'Bayer drawing 11991, 45 cc square bottle, 28-400',
  bodyDiameter: 35.71, // across flats; 46.10 across corners
  squareCorner: 5.3,
  height: 54.38,
  baseRadius: 4.75,
  // Shoulder and neck heights not dimensioned: scaled off the front views
  shoulderRadius: 5.3,
  squareShoulderCornerStart: 34,
  neckDiameter: 24.99,
  neckCollarHeight: 2.2,
  beadDiameter: 28.83,
  beadHeight: 2.24,
  finishHeight: 10.16,
  threadDiameter: 27.38,
  rootDiameter: 24.99,
  boreDiameter: 21.44,
  threadStart: 1.17,
  lipRadius: 0.5,
  threadPitch: INCH / 6,
  threadTurns: 1,
  labelPanel: { fromBase: 4.75, height: 29.5 },
  // Recessed base panel per the bottom view; depth not dimensioned
  pushUp: { depth: 1.5, diameter: 24 },
};

/**
 * 28 mm push-and-turn outer shells from STEP (07/01/2026), each with the
 * push-and-turn graphic on the top: T1 flat top with four raised grip arcs and
 * the graphic debossed, T2 dished top with a raised rim and the graphic raised.
 * Both 36.4 OD × 18.17 tall; skirt ID 31.7 leaves room for an inner threaded
 * cap that is not in the files. Shell + top insert 5.3 cm³ (≈ 4.8 g PP).
 */
const CAP_28_SHELL: Omit<ClosureDrawing, 'source' | 'model'> = {
  topDiameter: 36.4,
  bottomDiameter: 36.2,
  height: 18.17,
  bottomBandHeight: 0,
  ribCount: 24,
  ribDepth: 0.25,
  // Deck underside 14.4 above the skirt bottom, resting on an inner cap ~1.6
  // above the lip: the skirt ends at the bottle's neck-to-shoulder blend
  skirtDepth: 12.8,
  topPictorial: 'push-and-turn',
  material: 'PP',
};

const CLOSURE_T1_28: ClosureDrawing = {
  ...CAP_28_SHELL,
  source: 'T1 28 cap with graphic, STEP 07/01/2026 (flat top, grip arcs)',
  model: { source: 'T1_28_Cap_withGraphic_07012026 (1).STEP', url: '/models/t1-28-cap.glb' },
};

const CLOSURE_T2_28: ClosureDrawing = {
  ...CAP_28_SHELL,
  topDiameter: 36.35,
  source: 'T2 28 cap with graphic, STEP 07/01/2026 (dished top)',
  model: { source: 'T2_28_Cap_withGraphic_07012026.STEP', url: '/models/t2-28-cap.glb' },
};

const SQUARE_45: StockBottleSpec = {
  name: '45 cc Square Bottle',
  capacity: 45,
  plasticWeight: 8,
  diameter: 35.71,
  height: 54.38,
  neckFinish: '28-400',
  drawing: DRAWING_45_SQUARE,
  closure: CLOSURE_ULTRA_LOC_28,
  capStyle: 'child-resistant',
};

export const PHARMACEUTICAL_BOTTLES: StockBottleSpec[] = [
  SQUARE_45,
  // Transformer 28 mm caps on the 28-400 finish (T 27.38 vs the Transformer
  // bottle's 27.5): the 31.7 skirt ID clears the 28.83 bead, and the 12.8 skirt
  // stops above the 14.6 lip-to-shoulder drop. The 36.4 OD overhangs the 35.71
  // flats by ~0.35 per side but sits inside the 46.10 corners.
  { ...SQUARE_45, name: '45 cc Square Bottle + Transformer T1 cap', closure: CLOSURE_T1_28 },
  { ...SQUARE_45, name: '45 cc Square Bottle + Transformer T2 cap', closure: CLOSURE_T2_28 },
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

/**
 * Transformer 38cc bottle from STEP (Rhino 7.16), 2 mm wall. Rounded
 * rectangular body 47.9 × 34.7, tapering in towards the shoulder on the wide
 * faces; 54.43 tall. Finish: neck 25.0 OD, bore 21.0, one thread to 27.5 OD
 * running 1.5–7.5 below the lip. Solid 15.34 cm³ (≈ 14.6 g HDPE).
 */
const TRANSFORMER_38: BottleModel = {
  source: 'Transformer_38cc_bottle_2mm_wall.stp',
  url: '/models/transformer-38cc-bottle.glb',
  finishTop: 54.43,
  // 28 mm closures are 6 TPI
  threadPitch: INCH / 6,
  capacity: 43.3,
  surfaceArea: 80.6,
};

function buildTransformerBottles(template?: Partial<Bottle>): Bottle[] {
  return [
    { name: 'Transformer 38 cc + T1 cap', closure: CLOSURE_T1_28 },
    { name: 'Transformer 38 cc + T2 cap', closure: CLOSURE_T2_28 },
  ].map(({ name, closure }) => {
    const [bottle] = buildStockBottles(
      [{ name, capacity: 38, plasticWeight: 14.6, diameter: 47.89, height: 54.43, neckFinish: '28 mm (T 27.5)', closure, capStyle: 'child-resistant' }],
      'pharmaceutical',
      { ...template, shape: 'oval' }
    );
    bottle.dimensions = {
      ...bottle.dimensions,
      widthRatio: 0.73,
      neckDiameter: 27.5,
      neckHeight: 13,
      baseDiameter: 47.89,
      wallThickness: 2,
    };
    bottle.model = TRANSFORMER_38;
    bottle.volume = VolumeCalculator.calculate(bottle);
    bottle.surfaceArea = VolumeCalculator.calculateSurfaceArea(bottle);
    return bottle;
  });
}

/**
 * Lynkuet "Remarkable" from STEP: two solid bodies, the outside of the bottle
 * and of its cap, with no wall, cavity or neck finish modelled. Bottle is a
 * rounded square 48.0 × 48.0 over the flats (Ø52.3 across the corners),
 * 52.36 to the shoulder land, which is Ø34.8 and flat where the cap sits.
 * Outside volume 95.37 cm³ and area 108.3 cm², so a 0.5–1.0 mm wall leaves
 * 90–84 mL; capacity is the nominal 90 cc. Cap is a plain Ø37.4 × 13.84
 * cylinder with chamfered edges.
 */
const CLOSURE_LYNKUET: ClosureDrawing = {
  source: 'Lynkuet Remarkable cap, STEP (outside only, no thread)',
  model: { source: 'Lynkuet Remarkable .stp', url: '/models/lynkuet-cap.glb' },
  topDiameter: 37.38,
  bottomDiameter: 37.38,
  height: 13.84,
  bottomBandHeight: 0,
  ribCount: 0,
  ribDepth: 0,
  // Rests on the shoulder land; the neck it covers is not in the file
  skirtDepth: 0,
  material: 'PP',
};

const LYNKUET_90: BottleModel = {
  source: 'Lynkuet Remarkable .stp',
  url: '/models/lynkuet-90cc-bottle.glb',
  finishTop: 52.36,
  capacity: 90,
  surfaceArea: 108.3,
};

function buildLynkuetBottle(template?: Partial<Bottle>): Bottle {
  const [bottle] = buildStockBottles(
    [
      {
        name: 'Lynkuet 90 cc Remarkable',
        capacity: 90,
        // 108.3 cm² × ~0.8 mm × 0.955 g/cm³ HDPE; no wall in the CAD
        plasticWeight: 8.3,
        diameter: 48,
        height: 52.36,
        neckFinish: 'Not in CAD',
        closure: CLOSURE_LYNKUET,
        capStyle: 'screw-cap',
      },
    ],
    'pharmaceutical',
    { ...template, shape: 'packer' }
  );
  bottle.dimensions = {
    ...bottle.dimensions,
    widthRatio: 1,
    neckDiameter: 34.8,
    neckHeight: 4,
    baseDiameter: 48,
  };
  bottle.model = LYNKUET_90;
  bottle.volume = VolumeCalculator.calculate(bottle);
  bottle.surfaceArea = VolumeCalculator.calculateSurfaceArea(bottle);
  return bottle;
}

export function buildPharmaceuticalBottles(template?: Partial<Bottle>): Bottle[] {
  return [
    ...buildStockBottles(PHARMACEUTICAL_BOTTLES, 'pharmaceutical', template),
    ...buildTransformerBottles(template),
    buildLynkuetBottle(template),
  ];
}
