/**
 * Hero Closure Panel
 * The closure on the hero bottle: what it is, how it sits on the finish, and
 * controls to see through it and watch it screw on.
 */

import { Bottle } from '@/types/bottle';
import { CAP_STYLE_NAMES } from '@/types/bottle';
import { closureLabel } from '@/services/portfolioService';
import { useClosureView } from '@/components/3d/closureView';
import { ClosurePreview } from './ClosureGallery';
import { CircleDot, Eye, EyeOff, Pause, Play, RotateCcw } from 'lucide-react';

const mm = (v: number) => `${v.toFixed(2)} mm`;

export default function HeroClosurePanel({ bottle }: { bottle: Bottle }) {
  const closure = bottle.closure;
  const { xray, progress, playing, setXray, setProgress, play, pause, reset } = useClosureView();
  const thread = bottle.profile?.thread;
  const canScrew = Boolean(thread || bottle.model?.threadPitch);

  return (
    <div className="rounded-lg border-2 border-amber-300 bg-amber-50/40 p-2.5 space-y-2.5">
      <div className="flex items-center gap-2">
        <CircleDot className="w-4 h-4 text-amber-600" />
        <h3 className="text-sm font-semibold text-gray-900">Closure on this bottle</h3>
      </div>

      {!closure ? (
        <p className="text-[11px] text-gray-600">
          {CAP_STYLE_NAMES[bottle.capStyle] ?? bottle.capStyle} (generic): no closure drawing is linked to{' '}
          {bottle.name}.
        </p>
      ) : (
        <>
          <ClosurePreview closure={closure} color={bottle.capColor} />
          <div>
            <div className="text-xs font-semibold text-gray-900 leading-snug">{closureLabel(bottle)}</div>
            <div className="text-[10px] text-gray-500 leading-snug">{closure.source}</div>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <Spec label="Style" value={CAP_STYLE_NAMES[bottle.capStyle] ?? bottle.capStyle} />
            <Spec label="Material" value={closure.material} />
            <Spec label="OD top / skirt" value={`${closure.topDiameter.toFixed(1)} / ${closure.bottomDiameter.toFixed(1)} mm`} />
            <Spec label="Height" value={mm(closure.height)} />
            <Spec label="Skirt below lip" value={mm(closure.skirtDepth)} />
            <Spec label="Bottle finish" value={bottle.dimensions.neckFinish} />
            {thread && (
              <>
                <Spec label="Finish T / E" value={`${(thread.crestRadius * 2).toFixed(2)} / ${(thread.rootRadius * 2).toFixed(2)} mm`} />
                <Spec label="Thread lead" value={`${thread.pitch.toFixed(2)} mm (${(25.4 / thread.pitch).toFixed(0)} TPI)`} />
              </>
            )}
            {closure.model && <Spec label="Geometry" value="Supplier CAD" />}
          </dl>

          <div className="border-t border-amber-200 pt-2 space-y-2">
            <button
              onClick={() => setXray(!xray)}
              className={`w-full flex items-center justify-center gap-2 px-2 py-1.5 rounded-md text-xs font-medium border ${
                xray ? 'bg-slate-800 text-white border-slate-800' : 'bg-white text-gray-700 border-gray-300 hover:border-amber-400'
              }`}
            >
              {xray ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              {xray ? 'Solid closure' : 'See through closure (X-ray)'}
            </button>

            {canScrew ? (
              <>
                <div className="flex gap-1.5">
                  <button
                    onClick={() => {
                      if (playing) return pause();
                      if (!xray) setXray(true);
                      play();
                    }}
                    className="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium bg-amber-500 text-white hover:bg-amber-600"
                  >
                    {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    {playing ? 'Pause' : progress < 1 ? 'Continue applying' : 'Apply closure'}
                  </button>
                  <button
                    onClick={reset}
                    title="Seat the closure"
                    className="px-2 py-1.5 rounded-md text-xs border border-gray-300 bg-white text-gray-600 hover:border-amber-400"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
                <label className="block">
                  <div className="flex justify-between text-[10px] text-gray-500">
                    <span>Lifted</span>
                    <span>{Math.round(progress * 100)}% applied</span>
                    <span>Seated</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.005}
                    value={progress}
                    onChange={(e) => setProgress(parseFloat(e.target.value))}
                    className="w-full accent-amber-500"
                  />
                </label>
              </>
            ) : (
              <p className="text-[10px] text-gray-500">No thread data on this bottle to screw the closure on.</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] text-gray-500">{label}</dt>
      <dd className="text-gray-900 font-medium truncate" title={value}>{value}</dd>
    </div>
  );
}
