/**
 * Main Content Component
 * 3D viewport and visualization area with bottom panels for
 * bottle library, generated bottles display, and comparison views.
 */

import React, { Suspense, lazy, useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { useStore, useActiveSeries } from '@/store';
import { ComparisonService } from '@/services/comparisonService';
import { useCompareSelection } from '../comparison-mode/compareSelection';
import BottleLibrary from '../bottle-generator/BottleLibrary';
import LineupShelf from '../lineup-builder/LineupShelf';
import GeneratedBottlesDisplay from '../lineup-builder/GeneratedBottlesDisplay';
import PortfolioEvaluation from '../fill-simulator/PortfolioEvaluation';

// Lazy load heavy components for better initial load performance
const Scene3D = lazy(() => import('../3d/Scene3D'));
const FillScene3D = lazy(() => import('../fill-simulator/FillScene3D'));
const ComparisonChart = lazy(() => import('../comparison-mode/ComparisonChart'));
const ComparisonTable = lazy(() => import('../comparison-mode/ComparisonTable'));
const AnalysisReport = lazy(() => import('../comparison-mode/AnalysisReport'));
const PortfolioDimensionComparison = lazy(() => import('../comparison-mode/PortfolioDimensionComparison'));
const ClosureComparison = lazy(() => import('../comparison-mode/ClosureComparison'));

const MIN_PANEL_HEIGHT = 120;
const MAX_PANEL_HEIGHT = 500;
const DEFAULT_PANEL_HEIGHT = 192; // equivalent to h-48

export default function MainContent() {
  const { ui, bottleSeries } = useStore();
  const activeSeries = useActiveSeries();

  // Resizable bottom panel state
  const [panelHeight, setPanelHeight] = useState(DEFAULT_PANEL_HEIGHT);
  const isDragging = useRef(false);
  const startY = useRef(0);
  const startHeight = useRef(0);

  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    isDragging.current = true;
    startY.current = e.clientY;
    startHeight.current = panelHeight;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
  }, [panelHeight]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) return;
      const delta = startY.current - e.clientY;
      const newHeight = Math.min(MAX_PANEL_HEIGHT, Math.max(MIN_PANEL_HEIGHT, startHeight.current + delta));
      setPanelHeight(newHeight);
    };

    const handleMouseUp = () => {
      if (isDragging.current) {
        isDragging.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  // Portfolios picked in the Compare tab
  const { A, B, units, view } = useCompareSelection();
  const picked = useMemo(
    () =>
      [A, B].flatMap((pick, side) => {
        const series = bottleSeries[pick.portfolioId];
        if (!series) return [];
        const bottles = pick.bottleIds
          ? series.bottles.filter((b) => pick.bottleIds!.includes(b.id))
          : series.bottles;
        return bottles.length ? [{ series: { ...series, bottles }, side }] : [];
      }),
    [A, B, bottleSeries]
  );
  const compareSides = useMemo(() => picked.map((p) => p.series), [picked]);
  const compareSideIndex = useMemo(() => picked.map((p) => p.side), [picked]);
  const [compSeries1, compSeries2] = compareSides;
  const coverage = useMemo(
    () => (compSeries1 && compSeries2 ? ComparisonService.compareSeries(compSeries1, compSeries2) : null),
    [compSeries1, compSeries2]
  );

  const isComparisonView = ui.activeTab === 'comparison';
  const isFillView = ui.activeTab === 'fill';

  return (
    <main className="flex-1 flex flex-col overflow-hidden bg-gray-100">
      {/* Main viewport */}
      <div className="flex-1 relative min-h-0">
        {isComparisonView ? (
          /* Comparison view replaces 3D viewport */
          <Suspense fallback={<LoadingSpinner />}>
            <div className="w-full h-full overflow-auto p-6 space-y-6">
              {compareSides.length === 0 ? (
                <div className="text-sm text-gray-500 text-center py-12">
                  Pick a portfolio and the bottles to compare in the sidebar.
                </div>
              ) : view === 'dimensions' ? (
                <PortfolioDimensionComparison sides={compareSides} sideIndex={compareSideIndex} units={units} />
              ) : view === 'closures' ? (
                <ClosureComparison sides={compareSides} sideIndex={compareSideIndex} units={units} />
              ) : !coverage || !compSeries1 || !compSeries2 ? (
                <div className="text-sm text-gray-500 text-center py-12">
                  Fill coverage needs bottles picked on both sides.
                </div>
              ) : (
                <>
                  <ComparisonChart series1={compSeries1} series2={compSeries2} comparison={coverage} />
                  <ComparisonTable series1={compSeries1} series2={compSeries2} comparison={coverage} />
                  <AnalysisReport series1={compSeries1} series2={compSeries2} comparison={coverage} />
                </>
              )}
            </div>
          </Suspense>
        ) : isFillView ? (
          /* Fill Simulator 3D viewport */
          <Suspense fallback={<LoadingSpinner />}>
            <FillScene3D />
          </Suspense>
        ) : (
          /* Normal 3D viewport */
          <>
            <Suspense fallback={<LoadingSpinner />}>
              <Scene3D />
            </Suspense>

            {/* Overlay controls */}
            <div className="absolute top-4 right-4 flex gap-2">
              <ViewControls />
            </div>

            {/* Grid toggle indicator */}
            {ui.showGrid && (
              <div className="absolute bottom-4 left-4 text-xs text-gray-500 bg-white/80 px-2 py-1 rounded">
                Grid: 10mm
              </div>
            )}
          </>
        )}
      </div>

      {/* Bottom panel - context-dependent, resizable */}
      {!isComparisonView && (
        <div className="flex flex-col flex-shrink-0" style={{ height: `${panelHeight}px` }}>
          {/* Resize handle */}
          <div
            onMouseDown={handleResizeStart}
            className="h-1.5 bg-gray-200 hover:bg-primary-300 cursor-row-resize flex items-center justify-center group transition-colors"
          >
            <div className="w-8 h-0.5 bg-gray-400 group-hover:bg-primary-500 rounded-full" />
          </div>
          {/* Panel content */}
          <div className="flex-1 bg-white border-t border-gray-200 overflow-hidden">
            {isFillView ? (
              <PortfolioEvaluation />
            ) : ui.activeTab === 'lineup' ? (
              activeSeries ? (
                <GeneratedBottlesDisplay />
              ) : (
                <LineupShelf />
              )
            ) : (
              <div className="p-4">
                <BottleLibrary />
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
}

function LoadingSpinner() {
  return (
    <div className="w-full h-full flex items-center justify-center bg-gray-100">
      <div className="flex flex-col items-center gap-4">
        <div className="spinner" />
        <span className="text-gray-500">Loading 3D scene...</span>
      </div>
    </div>
  );
}

function ViewControls() {
  const { ui, toggleGrid, toggleMeasurements, setViewMode } = useStore();

  return (
    <div className="flex gap-2 bg-white rounded-lg shadow-sm p-1">
      <button
        onClick={toggleGrid}
        className={`px-3 py-1.5 text-sm rounded ${
          ui.showGrid ? 'bg-primary-100 text-primary-700' : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Grid
      </button>
      <button
        onClick={toggleMeasurements}
        className={`px-3 py-1.5 text-sm rounded ${
          ui.showMeasurements ? 'bg-primary-100 text-primary-700' : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        Measurements
      </button>
      <div className="w-px bg-gray-200" />
      <button
        onClick={() => setViewMode('3d')}
        className={`px-3 py-1.5 text-sm rounded ${
          ui.viewMode === '3d' ? 'bg-primary-100 text-primary-700' : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        3D
      </button>
      <button
        onClick={() => setViewMode('2d')}
        className={`px-3 py-1.5 text-sm rounded ${
          ui.viewMode === '2d' ? 'bg-primary-100 text-primary-700' : 'text-gray-600 hover:bg-gray-100'
        }`}
      >
        2D
      </button>
    </div>
  );
}
