/**
 * Bottle 3D Component
 * Renders a 3D bottle mesh based on bottle parameters
 */

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { Bottle, BottleModel, ClosureDrawing, CollarDrawing, DrawingProfile, LabelArtwork } from '@/types';
import { useStore } from '@/store';
import { profileTop, sectionPoint } from '@/services/drawingProfile';
import {
  createClosureGeometries,
  createCollarGeometries,
  createClosureTopTexture,
  createFlipTopGeometries,
  createLabelGeometry,
  createProfileBodyGeometry,
  createThreadGeometry,
  createCapThreadGeometry,
} from './drawingGeometry';
import { APPLY_SECONDS, useClosureView } from './closureView';
import { closureLabel } from '@/services/portfolioService';

interface Bottle3DProps {
  bottle: Bottle;
  position: [number, number, number];
  isSelected?: boolean;
  showMeasurements?: boolean;
  /** Render as a faded ghost behind a hero bottle. */
  dimmed?: boolean;
  /** The hero: closure callout, X-ray and screw-on animation. */
  hero?: boolean;
  /** Replaces the default click behaviour (making the bottle the active library bottle). */
  onSelect?: () => void;
}

const DIMMED_OPACITY = 0.12;
const XRAY_OPACITY = 0.22;

export default function Bottle3D({ 
  bottle, 
  position, 
  isSelected = false,
  showMeasurements = false,
  dimmed = false,
  hero = false,
  onSelect,
}: Bottle3DProps) {
  const meshRef = useRef<THREE.Group>(null);
  const { setActiveBottle } = useStore();
  
  // Generate bottle geometry based on shape
  // Use JSON-serialized dimensions as dependency to ensure proper change detection
  const dimensionsKey = JSON.stringify(bottle.dimensions);
  const { bodyGeometry, neckGeometry, capGeometry } = useMemo(() => {
    return generateBottleGeometry(bottle);
  }, [bottle.shape, dimensionsKey, bottle.capStyle]);
  
  const opacity = dimmed ? DIMMED_OPACITY : bottle.opacity;

  // Materials
  const bodyMaterial = useMemo(() => {
    return new THREE.MeshPhysicalMaterial({
      color: bottle.bodyColor,
      transparent: opacity < 1,
      opacity,
      depthWrite: !dimmed,
      roughness: 0.2,
      metalness: 0,
      clearcoat: 0.3,
      clearcoatRoughness: 0.2,
    });
  }, [bottle.bodyColor, opacity, dimmed]);
  
  const capMaterial = useMemo(() => {
    return new THREE.MeshStandardMaterial({
      color: bottle.capColor,
      transparent: dimmed,
      opacity: dimmed ? DIMMED_OPACITY : 1,
      depthWrite: !dimmed,
      roughness: 0.5,
      metalness: 0.1,
    });
  }, [bottle.capColor, dimmed]);
  
  // Selection highlight animation
  useFrame((state) => {
    if (meshRef.current && isSelected) {
      meshRef.current.rotation.y = Math.sin(state.clock.elapsedTime * 2) * 0.05;
    }
  });
  
  const handleClick = (e: any) => {
    e.stopPropagation?.();
    if (onSelect) {
      onSelect();
    } else {
      setActiveBottle(bottle.id);
    }
  };
  
  const dims = bottle.dimensions;

  if (bottle.model || bottle.profile) {
    const finishTop = bottle.model ? bottle.model.finishTop : profileTop(bottle.profile!);
    return (
      <group ref={meshRef} position={position} onClick={handleClick}>
        {bottle.model ? (
          <ModelBottle
            model={bottle.model}
            closure={bottle.closure}
            bodyColor={bottle.bodyColor}
            capColor={bottle.capColor}
            opacity={opacity}
            dimmed={dimmed}
            live={hero}
          />
        ) : (
          <DrawingBottle
            profile={bottle.profile!}
            closure={bottle.closure}
            collar={bottle.collar}
            label={bottle.label}
            bodyColor={bottle.bodyColor}
            capColor={bottle.capColor}
            opacity={opacity}
            dimmed={dimmed}
            live={hero}
          />
        )}
        {hero && bottle.closure && (
          <ClosureCallout
            label={closureLabel(bottle)}
            x={Math.max(bottle.closure.topDiameter, bottle.closure.bottomDiameter) / 2}
            y={finishTop - bottle.closure.skirtDepth + bottle.closure.height * 0.5}
          />
        )}
        {isSelected && (
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[dims.diameter / 2 + 5, dims.diameter / 2 + 8, 32]} />
            <meshBasicMaterial color="#3b82f6" transparent opacity={0.5} />
          </mesh>
        )}
        {showMeasurements && (
          <Html
            center
            position={[
              0,
              finishTop + (bottle.closure ? bottle.closure.height - bottle.closure.skirtDepth : 0) + 20,
              0,
            ]}
          >
            <div className="bg-white/90 px-2 py-1 rounded shadow text-xs font-medium whitespace-nowrap">
              {bottle.name}
            </div>
          </Html>
        )}
      </group>
    );
  }
  
  // Calculate body height used in geometry (body minus neck for shapes that include shoulder)
  const bodyOnlyHeight = dims.bodyHeight - dims.neckHeight;
  
  // Cap dimensions for positioning
  const capHeight = dims.neckDiameter * 0.5;
  // Adjust cap height based on style
  let effectiveCapHeight = capHeight;
  switch (bottle.capStyle) {
    case 'child-resistant': effectiveCapHeight = capHeight * 1.2; break;
    case 'flip-top': effectiveCapHeight = capHeight * 0.8; break;
    case 'dropper': effectiveCapHeight = capHeight * 2.5; break;
    case 'pump': effectiveCapHeight = capHeight * 2; break;
    case 'spray': effectiveCapHeight = capHeight * 1.8; break;
    default: effectiveCapHeight = capHeight; break;
  }
  
  return (
    <group
      ref={meshRef}
      position={position}
      onClick={handleClick}
    >
      {/* Body - positioned so bottom sits at y=0 */}
      <mesh
        geometry={bodyGeometry}
        material={bodyMaterial}
        castShadow={!dimmed}
        receiveShadow
        position={[0, 0, 0]}
      />
      
      {/* Neck - sits on top of body */}
      <mesh
        geometry={neckGeometry}
        material={bodyMaterial}
        castShadow={!dimmed}
        position={[0, bodyOnlyHeight, 0]}
      />
      
      {/* Cap - sits on top of neck */}
      <mesh
        geometry={capGeometry}
        material={capMaterial}
        castShadow={!dimmed}
        position={[0, bodyOnlyHeight + dims.neckHeight + effectiveCapHeight / 2, 0]}
      />
      
      {/* Selection ring */}
      {isSelected && (
        <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[dims.diameter / 2 + 5, dims.diameter / 2 + 8, 32]} />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.5} />
        </mesh>
      )}
      
      {/* Label zones */}
      {!dimmed && bottle.labelZones.map((zone) => (
        <mesh
          key={zone.id}
          position={[0, bodyOnlyHeight - zone.topOffset - zone.height / 2, 0]}
        >
          <cylinderGeometry
            args={[
              dims.diameter / 2 + 0.5,
              dims.diameter / 2 + 0.5,
              zone.height,
              32,
              1,
              true,
              0,
              (zone.wrapAngle / 360) * Math.PI * 2
            ]}
          />
          <meshBasicMaterial
            color={zone.color || '#e5e7eb'}
            transparent
            opacity={0.3}
            side={THREE.DoubleSide}
          />
        </mesh>
      ))}
      
      {/* Measurements overlay */}
      {showMeasurements && (
        <Html
          center
          position={[0, bodyOnlyHeight + dims.neckHeight + effectiveCapHeight + 20, 0]}
        >
          <div className="bg-white/90 px-2 py-1 rounded shadow text-xs font-medium whitespace-nowrap">
            {bottle.name}
          </div>
        </Html>
      )}
    </group>
  );
}

/**
 * Bottle traced from a drawing: revolved shell, helical thread, label panel
 * edges, and the drawn closure seated on the finish.
 */
export function DrawingBottle({
  profile,
  closure,
  collar,
  label,
  bodyColor,
  capColor,
  opacity,
  dimmed,
  live = false,
}: {
  profile: DrawingProfile;
  closure?: ClosureDrawing;
  collar?: CollarDrawing;
  label?: LabelArtwork;
  bodyColor: string;
  capColor: string;
  opacity: number;
  dimmed: boolean;
  /** Follow the closure view (X-ray, screw-on). */
  live?: boolean;
}) {
  const body = useMemo(() => createProfileBodyGeometry(profile), [profile]);
  const thread = useMemo(() => createThreadGeometry(profile), [profile]);
  const capThread = useMemo(() => (live ? createCapThreadGeometry(profile) : null), [profile, live]);

  // Satin blow-moulded HDPE rather than glossy plastic
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: bodyColor,
        roughness: 0.55,
        metalness: 0,
        clearcoat: 0.05,
        sheen: 0.3,
        sheenRoughness: 0.8,
        transparent: opacity < 1,
        opacity,
        depthWrite: !dimmed,
        side: THREE.DoubleSide,
      }),
    [bodyColor, opacity, dimmed]
  );

  const labelEdges = useMemo(() => {
    if (!profile.labelPanel || label) return [];
    const r = profile.outer.reduce((m, [pr]) => Math.max(m, pr), 0) + 0.15;
    const { bottomY, height } = profile.labelPanel;
    return [bottomY, bottomY + height].map((y) => {
      const pts: THREE.Vector3[] = [];
      for (let i = 0; i < 96; i++) {
        const [x, z] = sectionPoint(profile.oval, r, y, (i / 96) * Math.PI * 2);
        pts.push(new THREE.Vector3(x, y, z));
      }
      return new THREE.BufferGeometry().setFromPoints(pts);
    });
  }, [profile, label]);

  return (
    <group>
      <mesh geometry={body} material={material} castShadow={!dimmed} receiveShadow />
      {thread && <mesh geometry={thread} material={material} castShadow={!dimmed} />}
      {label && !profile.oval && <LabelModel profile={profile} label={label} opacity={opacity} dimmed={dimmed} />}
      {!dimmed && labelEdges.map((geo, i) => (
        <lineLoop key={i} geometry={geo}>
          <lineBasicMaterial color="#94a3b8" transparent opacity={0.55} />
        </lineLoop>
      ))}
      {collar && (
        <group position={[0, collar.seatY, 0]}>
          <CollarModel collar={collar} color={bodyColor} opacity={dimmed ? opacity : 1} />
        </group>
      )}
      {closure && (
        <SeatedClosure
          closure={closure}
          seatY={profileTop(profile) - closure.skirtDepth}
          color={capColor}
          opacity={dimmed ? opacity : 1}
          live={live}
          pitch={profile.thread?.pitch}
          travel={profile.thread ? profile.thread.endY - profile.thread.startY + profile.thread.pitch / 2 : undefined}
          capThread={capThread}
        />
      )}
    </group>
  );
}

/**
 * Closure on the finish. Live (hero) closures follow the closure view: lifted
 * by `travel` and turned back along the thread when not seated, see-through
 * in X-ray, with the internal cap thread drawn.
 */
function SeatedClosure({
  closure,
  seatY,
  color,
  opacity,
  live,
  pitch,
  travel,
  capThread,
}: {
  closure: ClosureDrawing;
  seatY: number;
  color: string;
  opacity: number;
  live: boolean;
  pitch?: number;
  travel?: number;
  /** Internal thread in bottle coordinates for the seated closure. */
  capThread?: THREE.BufferGeometry | null;
}) {
  const progress = useClosureView((s) => (live ? s.progress : 1));
  const xray = useClosureView((s) => live && s.xray);

  useFrame((_, delta) => {
    if (!live) return;
    const s = useClosureView.getState();
    if (!s.playing) return;
    const next = s.progress + delta / APPLY_SECONDS;
    useClosureView.setState(next >= 1 ? { progress: 1, playing: false } : { progress: next });
  });

  const lift = pitch && travel ? (1 - progress) * travel : 0;
  const turn = pitch ? (lift / pitch) * Math.PI * 2 : 0;
  const capOpacity = xray ? XRAY_OPACITY : opacity;

  const threadMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.85),
        roughness: 0.5,
        transparent: true,
        opacity: 0.85,
      }),
    [color]
  );

  return (
    <group position={[0, seatY + lift, 0]} rotation={[0, turn, 0]}>
      <ClosureModel closure={closure} color={color} opacity={capOpacity} />
      {xray && capThread && <mesh geometry={capThread} material={threadMaterial} position={[0, -seatY, 0]} />}
    </group>
  );
}

/** Label beside the hero's closure naming the closure drawing. */
function ClosureCallout({ label, x, y }: { label: string; x: number; y: number }) {
  return (
    <Html position={[x + 2, y, 0]} style={{ pointerEvents: 'none' }} zIndexRange={[10, 0]}>
      <div className="flex items-center -translate-y-1/2">
        <div className="w-8 h-px bg-amber-400" />
        <div className="bg-slate-900/90 text-white px-2 py-1 rounded shadow text-[11px] font-medium whitespace-nowrap border-l-2 border-amber-400">
          <span className="text-amber-300 uppercase tracking-wider text-[9px] block leading-tight">Closure</span>
          {label}
        </div>
      </div>
    </Html>
  );
}

/** Bottle from supplier CAD, with the closure seated on the finish. */
function ModelBottle({
  model,
  closure,
  bodyColor,
  capColor,
  opacity,
  dimmed,
  live = false,
}: {
  model: BottleModel;
  closure?: ClosureDrawing;
  bodyColor: string;
  capColor: string;
  opacity: number;
  dimmed: boolean;
  live?: boolean;
}) {
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: bodyColor,
        roughness: 0.55,
        metalness: 0,
        clearcoat: 0.05,
        sheen: 0.3,
        sheenRoughness: 0.8,
        transparent: opacity < 1,
        opacity,
        depthWrite: !dimmed,
        side: THREE.DoubleSide,
      }),
    [bodyColor, opacity, dimmed]
  );

  return (
    <group>
      <Suspense fallback={null}>
        <CadMesh url={model.url} material={material} castShadow={!dimmed} />
      </Suspense>
      {closure && (
        <SeatedClosure
          closure={closure}
          seatY={model.finishTop - closure.skirtDepth}
          color={capColor}
          opacity={dimmed ? opacity : 1}
          live={live}
          pitch={model.threadPitch}
          travel={model.threadPitch ? model.threadPitch * 1.5 : undefined}
        />
      )}
    </group>
  );
}

/** Every mesh in a GLB converted from STEP, drawn with one material. */
function CadMesh({ url, material, castShadow }: { url: string; material: THREE.Material; castShadow: boolean }) {
  const { scene } = useGLTF(url);
  const geometries = useMemo(() => {
    const out: THREE.BufferGeometry[] = [];
    scene.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) out.push((o as THREE.Mesh).geometry);
    });
    return out;
  }, [scene]);
  return (
    <>
      {geometries.map((geometry, i) => (
        <mesh key={i} geometry={geometry} material={material} castShadow={castShadow} receiveShadow />
      ))}
    </>
  );
}

/** Printed wrap label on the bottle wall. */
function LabelModel({
  profile,
  label,
  opacity,
  dimmed,
}: {
  profile: DrawingProfile;
  label: LabelArtwork;
  opacity: number;
  dimmed: boolean;
}) {
  const geometry = useMemo(() => createLabelGeometry(profile, label), [profile, label]);
  const maxAnisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const [texture, setTexture] = useState<THREE.Texture | null>(null);

  useEffect(() => {
    let current: THREE.Texture | null = null;
    let cancelled = false;
    new THREE.TextureLoader().load(label.imageUrl, (t) => {
      if (cancelled) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAnisotropy;
      current = t;
      setTexture(t);
    });
    return () => {
      cancelled = true;
      current?.dispose();
    };
  }, [label.imageUrl, maxAnisotropy]);

  const gloss = label.finish !== 'matte';
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        map: texture,
        // Rounded die-cut corners come through as transparent pixels
        alphaTest: 0.5,
        roughness: gloss ? 0.4 : 0.7,
        clearcoat: gloss ? 0.45 : 0,
        clearcoatRoughness: 0.22,
        metalness: 0,
        transparent: dimmed,
        opacity: dimmed ? opacity : 1,
        depthWrite: !dimmed,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    [texture, gloss, dimmed, opacity]
  );

  if (!texture) return null;
  return <mesh geometry={geometry} material={material} castShadow={!dimmed} receiveShadow />;
}

/** Collar from a drawing, with y = 0 at its base. */
function CollarModel({ collar, color, opacity }: { collar: CollarDrawing; color: string; opacity: number }) {
  const parts = useMemo(() => createCollarGeometries(collar), [collar]);
  // Seams at the base and top edge, so a white collar reads against a white bottle
  const seams = useMemo(() => {
    const a = collar.baseWidth / 2 + 0.15;
    const b = collar.baseDepth / 2 + 0.15;
    const r = collar.topDiameter / 2 + 0.1;
    const base: THREE.Vector3[] = [];
    const top: THREE.Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      base.push(new THREE.Vector3(a * Math.cos(t), 0.05, b * Math.sin(t)));
      top.push(new THREE.Vector3(r * Math.cos(t), collar.height, r * Math.sin(t)));
    }
    return [base, top].map((pts) => new THREE.BufferGeometry().setFromPoints(pts));
  }, [collar]);
  const faded = opacity < 1;
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        transparent: faded,
        opacity,
        depthWrite: !faded,
        roughness: 0.45,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    [color, opacity, faded]
  );
  const gripMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.85),
        transparent: faded,
        opacity,
        depthWrite: !faded,
        roughness: 0.7,
        side: THREE.DoubleSide,
      }),
    [color, opacity, faded]
  );
  return (
    <group>
      <mesh geometry={parts.shell} material={material} castShadow={!faded} receiveShadow />
      <mesh geometry={parts.grips} material={gripMaterial} castShadow={!faded} />
      {!faded && seams.map((geo, i) => (
        <lineLoop key={i} geometry={geo}>
          <lineBasicMaterial color="#64748b" transparent opacity={0.7} />
        </lineLoop>
      ))}
    </group>
  );
}

/** Closure from a drawing, with y = 0 at the bottom of the skirt. */
export function ClosureModel({
  closure,
  color,
  opacity = 1,
}: {
  closure: ClosureDrawing;
  color: string;
  opacity?: number;
}) {
  const parts = useMemo(() => createClosureGeometries(closure), [closure]);
  const flipTop = useMemo(() => createFlipTopGeometries(closure), [closure]);
  const topTexture = useMemo(() => createClosureTopTexture(closure), [closure]);
  const bottomEdge = useMemo(() => {
    const r = closure.bottomDiameter / 2 + 0.1;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      pts.push(new THREE.Vector3(r * Math.cos(t), 0.05, r * Math.sin(t)));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, [closure]);
  const faded = opacity < 1;
  const glossy = closure.style === 'flip-top';
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color,
        transparent: faded,
        opacity,
        depthWrite: !faded,
        roughness: glossy ? 0.22 : 0.6,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    [color, opacity, faded, glossy]
  );
  const shadeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(0.78),
        transparent: faded,
        opacity,
        depthWrite: !faded,
        roughness: 0.5,
        side: THREE.DoubleSide,
      }),
    [color, opacity, faded]
  );

  if (closure.model) {
    return (
      <Suspense fallback={null}>
        <CadMesh url={closure.model.url} material={material} castShadow={!faded} />
      </Suspense>
    );
  }

  return (
    <group>
      <mesh geometry={parts.skirt} material={material} castShadow={!faded} receiveShadow />
      <mesh geometry={parts.band} material={material} castShadow={!faded} />
      <mesh geometry={parts.top} material={material} castShadow={!faded} receiveShadow />
      {!faded && (
        <lineLoop geometry={bottomEdge}>
          <lineBasicMaterial color="#64748b" transparent opacity={0.6} />
        </lineLoop>
      )}
      {flipTop && (
        <>
          <mesh geometry={flipTop.notch} material={shadeMaterial} />
          <mesh geometry={flipTop.hinge} material={material} castShadow={!faded} />
          {!faded && (
            <lineLoop geometry={flipTop.partingLine}>
              <lineBasicMaterial color="#64748b" transparent opacity={0.6} />
            </lineLoop>
          )}
        </>
      )}
      {topTexture && !faded && (
        <mesh geometry={parts.topPanel}>
          <meshStandardMaterial
            map={topTexture}
            transparent
            roughness={0.6}
            polygonOffset
            polygonOffsetFactor={-1}
          />
        </mesh>
      )}
    </group>
  );
}

/**
 * Generate bottle geometry based on shape type.
 * All body geometries are created with their base at y=0.
 */
function generateBottleGeometry(bottle: Bottle) {
  const dims = bottle.dimensions;
  const bodyOnlyHeight = dims.bodyHeight - dims.neckHeight;
  
  let bodyGeometry: THREE.BufferGeometry;
  let neckGeometry: THREE.BufferGeometry;
  let capGeometry: THREE.BufferGeometry;
  
  switch (bottle.shape) {
    case 'boston-round':
      // LatheGeometry already starts at y=0
      bodyGeometry = createBostonRoundBody(dims);
      break;
    case 'cylinder': {
      // CylinderGeometry is centered at origin; translate so bottom is at y=0
      bodyGeometry = new THREE.CylinderGeometry(
        dims.diameter / 2,
        dims.diameter / 2,
        bodyOnlyHeight,
        32
      );
      bodyGeometry.translate(0, bodyOnlyHeight / 2, 0);
      break;
    }
    case 'oval':
      bodyGeometry = createOvalBody(dims);
      break;
    case 'modern-pharmaceutical':
      bodyGeometry = createModernPharmBody(dims);
      break;
    case 'packer':
    case 'wide-mouth':
      // LatheGeometry already starts at y=0
      bodyGeometry = createPackerBody(dims);
      break;
    default: {
      bodyGeometry = new THREE.CylinderGeometry(
        dims.diameter / 2,
        dims.diameter / 2,
        bodyOnlyHeight,
        32
      );
      bodyGeometry.translate(0, bodyOnlyHeight / 2, 0);
      break;
    }
  }
  
  // Neck geometry (common for all shapes) — bottom at y=0, translated up in JSX
  neckGeometry = new THREE.CylinderGeometry(
    dims.neckDiameter / 2,
    dims.neckDiameter / 2,
    dims.neckHeight,
    32
  );
  neckGeometry.translate(0, dims.neckHeight / 2, 0);
  
  // Cap geometry based on style
  capGeometry = createCapGeometry(bottle.capStyle, dims.neckDiameter);
  
  return { bodyGeometry, neckGeometry, capGeometry };
}

/**
 * Create Boston Round bottle body using lathe geometry
 */
function createBostonRoundBody(dims: Bottle['dimensions']): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  const segments = 32;
  
  const bodyRadius = dims.diameter / 2;
  const neckRadius = dims.neckDiameter / 2;
  const bodyHeight = dims.bodyHeight - dims.neckHeight;
  const shoulderHeight = dims.shoulderCurveRadius;
  
  // Base
  points.push(new THREE.Vector2(0, 0));
  points.push(new THREE.Vector2(bodyRadius, 0));
  
  // Body
  points.push(new THREE.Vector2(bodyRadius, bodyHeight - shoulderHeight));
  
  // Shoulder curve
  for (let i = 0; i <= segments / 4; i++) {
    const t = i / (segments / 4);
    const angle = t * Math.PI / 2;
    const r = bodyRadius - (bodyRadius - neckRadius) * Math.sin(angle);
    const h = bodyHeight - shoulderHeight + shoulderHeight * (1 - Math.cos(angle));
    points.push(new THREE.Vector2(r, h));
  }
  
  // Top
  points.push(new THREE.Vector2(neckRadius, bodyHeight));
  points.push(new THREE.Vector2(0, bodyHeight));
  
  return new THREE.LatheGeometry(points, 32);
}

/**
 * Create oval bottle body.
 * Base sits at y=0, top at y=bodyOnlyHeight.
 */
function createOvalBody(dims: Bottle['dimensions']): THREE.BufferGeometry {
  const widthRatio = dims.widthRatio || 0.6;
  const a = dims.diameter / 2;
  const b = a * widthRatio;
  const height = dims.bodyHeight - dims.neckHeight;
  const bevelThickness = Math.min(5, height * 0.05);
  const bevelSize = Math.min(5, a * 0.1);
  
  // Create elliptical cylinder using extrusion
  const shape = new THREE.Shape();
  const segments = 32;
  
  for (let i = 0; i <= segments; i++) {
    const angle = (i / segments) * Math.PI * 2;
    const x = a * Math.cos(angle);
    const y = b * Math.sin(angle);
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  
  const extrudeSettings = {
    depth: height,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 8,
  };
  
  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateX(-Math.PI / 2);
  // After rotation, geometry spans y from -bevelThickness to height+bevelThickness.
  // Shift up so the base sits at y=0.
  geometry.translate(0, bevelThickness, 0);
  
  return geometry;
}

/**
 * Create modern pharmaceutical bottle body (rounded rectangle).
 * Base sits at y=0, top at y=bodyOnlyHeight.
 */
function createModernPharmBody(dims: Bottle['dimensions']): THREE.BufferGeometry {
  const width = dims.diameter;
  const depth = width * (dims.widthRatio || 0.5);
  const height = dims.bodyHeight - dims.neckHeight;
  const radius = Math.min(dims.shoulderCurveRadius, width / 4, depth / 4);
  const bevelThickness = Math.min(3, height * 0.03);
  const bevelSize = Math.min(3, width * 0.05);
  
  // Create rounded rectangle shape
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -depth / 2;
  
  shape.moveTo(x + radius, y);
  shape.lineTo(x + width - radius, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + radius);
  shape.lineTo(x + width, y + depth - radius);
  shape.quadraticCurveTo(x + width, y + depth, x + width - radius, y + depth);
  shape.lineTo(x + radius, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - radius);
  shape.lineTo(x, y + radius);
  shape.quadraticCurveTo(x, y, x + radius, y);
  
  const extrudeSettings = {
    depth: height,
    bevelEnabled: true,
    bevelThickness,
    bevelSize,
    bevelSegments: 4,
  };
  
  const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geometry.rotateX(-Math.PI / 2);
  // After rotation, geometry spans y from -bevelThickness to height+bevelThickness.
  // Shift up so the base sits at y=0.
  geometry.translate(0, bevelThickness, 0);
  
  return geometry;
}

/**
 * Create packer/wide-mouth bottle body
 */
function createPackerBody(dims: Bottle['dimensions']): THREE.BufferGeometry {
  const points: THREE.Vector2[] = [];
  
  const bodyRadius = dims.diameter / 2;
  const neckRadius = dims.neckDiameter / 2;
  const bodyHeight = dims.bodyHeight - dims.neckHeight;
  const shoulderHeight = dims.shoulderCurveRadius;
  
  // Base
  points.push(new THREE.Vector2(0, 0));
  points.push(new THREE.Vector2(bodyRadius, 0));
  
  // Body (straight sides)
  points.push(new THREE.Vector2(bodyRadius, bodyHeight - shoulderHeight));
  
  // Short shoulder transition
  points.push(new THREE.Vector2(neckRadius, bodyHeight));
  
  // Top
  points.push(new THREE.Vector2(0, bodyHeight));
  
  return new THREE.LatheGeometry(points, 32);
}

/**
 * Create cap geometry based on style
 */
function createCapGeometry(style: Bottle['capStyle'], neckDiameter: number): THREE.BufferGeometry {
  const capRadius = neckDiameter / 2 * 1.2;
  const capHeight = neckDiameter * 0.5;
  
  switch (style) {
    case 'child-resistant':
      // Wider cap with ridges
      return new THREE.CylinderGeometry(
        capRadius * 1.1,
        capRadius * 1.1,
        capHeight * 1.2,
        32
      );
      
    case 'flip-top':
      // Cap with hinge indication
      const flipGeom = new THREE.CylinderGeometry(
        capRadius,
        capRadius,
        capHeight * 0.8,
        32
      );
      return flipGeom;
      
    case 'dropper':
      // Elongated dropper cap
      return new THREE.CylinderGeometry(
        capRadius * 0.7,
        capRadius * 0.5,
        capHeight * 2.5,
        32
      );
      
    case 'pump':
      // Pump dispenser (simplified)
      const pumpGeom = new THREE.CylinderGeometry(
        capRadius * 0.8,
        capRadius,
        capHeight * 2,
        32
      );
      return pumpGeom;
      
    case 'spray':
      // Spray nozzle
      return new THREE.CylinderGeometry(
        capRadius * 0.6,
        capRadius * 0.8,
        capHeight * 1.8,
        32
      );
      
    case 'screw-cap':
    default:
      return new THREE.CylinderGeometry(
        capRadius,
        capRadius,
        capHeight,
        32
      );
  }
}
