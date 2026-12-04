/**
 * Closure Comparison
 * The drawn closures on the picked bottles of each side, as 3D previews and a
 * measurement table with one column per closure.
 */

import { useMemo } from 'react';
import { BottleSeries } from '@/types/bottleSeries';
import { INCH } from '@/services/drawingProfile';
import { CapGroup, groupCaps } from '@/services/portfolioService';
import { ClosurePreview } from '@/components/lineup-builder/ClosureGallery';
import { CompareUnits } from './compareSelection';

interface Props {
  sides: BottleSeries[];
  /** 0 for side A, 1 for side B, per entry in `sides`. */
  sideIndex: number[];
  units: CompareUnits;
}

const SIDE_STYLE = [
  { letter: 'A', text: 'text-blue-600', badge: 'bg-blue-50 text-blue-700 border-blue-200' },
  { letter: 'B', text: 'text-emerald-600', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
];

interface Column {
  group: CapGroup;
  style: (typeof SIDE_STYLE)[number];
  portfolio: string;
}

const len = (mm: number, u: CompareUnits) => (u === 'mm' ? mm.toFixed(2) : (mm / INCH).toFixed(3));

const ROWS: { label: string; value: (c: Column, u: CompareUnits) => string; numeric?: (c: Column) => number }[] = [
  { label: 'Style', value: (c) => c.group.style },
  { label: 'Material', value: (c) => c.group.closure!.material },
  { label: 'OD top', value: (c, u) => len(c.group.closure!.topDiameter, u), numeric: (c) => c.group.closure!.topDiameter },
  { label: 'OD skirt', value: (c, u) => len(c.group.closure!.bottomDiameter, u), numeric: (c) => c.group.closure!.bottomDiameter },
  { label: 'Height', value: (c, u) => len(c.group.closure!.height, u), numeric: (c) => c.group.closure!.height },
  { label: 'Skirt below lip', value: (c, u) => len(c.group.closure!.skirtDepth, u), numeric: (c) => c.group.closure!.skirtDepth },
  {
    label: 'Height above lip',
    value: (c, u) => len(c.group.closure!.height - c.group.closure!.skirtDepth, u),
    numeric: (c) => c.group.closure!.height - c.group.closure!.skirtDepth,
  },
  { label: 'Knurl ribs', value: (c) => String(c.group.closure!.ribCount), numeric: (c) => c.group.closure!.ribCount },
  { label: 'Top', value: (c) => (c.group.closure!.topPictorial ? 'Push-and-turn graphic' : c.group.closure!.topText ? 'Embossed text' : 'Plain') },
  { label: 'Geometry', value: (c) => (c.group.closure!.model ? 'Supplier CAD' : 'From drawing') },
  { label: 'Bottle finish', value: (c) => c.group.finishes.join(', ') },
  { label: 'Used on', value: (c) => c.group.bottles.join(', ') },
];

export default function ClosureComparison({ sides, sideIndex, units }: Props) {
  const columns = useMemo<Column[]>(
    () =>
      sides.flatMap((s, i) =>
        groupCaps(s.bottles)
          .filter((g) => g.closure)
          .map((group) => ({ group, style: SIDE_STYLE[sideIndex[i] ?? i], portfolio: s.name }))
      ),
    [sides, sideIndex]
  );

  if (columns.length === 0) {
    return (
      <div className="text-sm text-gray-500 text-center py-12">
        None of the picked bottles has a closure drawing to compare.
      </div>
    );
  }

  const unit = units === 'mm' ? 'mm' : 'in';

  return (
    <div className="space-y-6">
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.min(columns.length, 4)}, minmax(0, 1fr))` }}>
        {columns.map((c, i) => (
          <div key={`${c.group.key}-${i}`} className="bg-white rounded-lg border border-gray-200 p-3 space-y-2">
            <div className="flex items-center gap-2">
              <span className={`px-1.5 py-0.5 rounded border text-[10px] font-bold ${c.style.badge}`}>{c.style.letter}</span>
              <span className="text-[11px] text-gray-500 truncate">{c.portfolio}</span>
            </div>
            <ClosurePreview closure={c.group.closure!} color={c.group.capColor} />
            <div className="text-xs font-semibold text-gray-900 leading-snug">{c.group.label}</div>
            <div className="text-[10px] text-gray-500 leading-snug">{c.group.source}</div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 overflow-x-auto">
        <div className="px-4 py-3 border-b border-gray-200">
          <h4 className="text-sm font-semibold text-gray-900">Closure measurements</h4>
          <p className="text-xs text-gray-500">
            Lengths in {unit}; differences are against the first closure
          </p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-gray-50 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
              <th className="px-4 py-2">Measurement</th>
              {columns.map((c, i) => (
                <th key={i} className={`px-4 py-2 text-right normal-case ${c.style.text}`}>
                  {c.style.letter} · {c.group.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {ROWS.map((row) => {
              const base = row.numeric?.(columns[0]);
              return (
                <tr key={row.label}>
                  <td className="px-4 py-2 text-gray-600 whitespace-nowrap">{row.label}</td>
                  {columns.map((c, i) => {
                    const v = row.numeric?.(c);
                    const delta = i > 0 && v !== undefined && base !== undefined ? v - base : null;
                    return (
                      <td key={i} className="px-4 py-2 text-right text-gray-900">
                        <span className={row.numeric ? 'font-mono' : 'text-xs'}>{row.value(c, units)}</span>
                        {delta !== null && Math.abs(delta) > 1e-6 && (
                          <span className={`block text-[10px] font-mono ${delta > 0 ? 'text-amber-700' : 'text-sky-700'}`}>
                            {delta > 0 ? '+' : '−'}
                            {row.label === 'Knurl ribs' ? Math.abs(delta) : len(Math.abs(delta), units)}
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
