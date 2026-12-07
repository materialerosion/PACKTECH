/**
 * Zustand Store
 * Central state management for the PACKTECH application
 */

import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';
import { v4 as uuidv4 } from 'uuid';
import {
  Bottle,
  BottleShape,
  BottleDimensions,
  Lineup,
  LineupPosition,
  LineupSettings,
  UIState,
  AppSettings,
  AppTab,
  ViewMode,
  DEFAULT_DIMENSIONS,
  DEFAULT_LINEUP_SETTINGS,
  DEFAULT_SHELF_DIMENSIONS,
  BottleSeries,
  SeriesComparison,
  GenerationConfig,
  DEFAULT_GENERATION_CONFIG,
  Product,
  BOTTLE_WHITE,
} from '@/types';
import { VolumeCalculator } from '@/services/volumeCalculator';
import { buildPharmaceuticalBottles } from '@/data/presets/pharmaceutical';
import { DEFAULT_PORTFOLIOS } from '@/data/presets/defaultPortfolios';
import { BottleGenerationService } from '@/services/bottleGenerationService';
import { ComparisonService } from '@/services/comparisonService';
import { HeadspaceResult } from '@/services/headspaceService';

// ─── Fill Simulation Types ────────────────────────────────────────────

export type FillSimStatus = 'idle' | 'configuring' | 'running' | 'settling' | 'redropping' | 'complete';

export interface ProductBodyState {
  id: string;
  position: [number, number, number];
  rotation: [number, number, number, number]; // quaternion
  isInside: boolean;
}

export interface FillSimulationResult {
  targetQuantity: number;
  actualQuantity: number;
  overflow: number;
  fillEfficiency: number;     // actual product volume / bottle internal volume
  bottleVolume: number;
  productVolume: number;
  totalProductVolume: number;
  simulationTime: number;     // seconds
  productPositions: ProductBodyState[];
  headspace?: HeadspaceResult;
}

/** A saved headspace run for one portfolio bottle. */
export interface HeadspaceAssessment {
  id: string;
  date: string;
  seriesId: string | null;
  seriesName: string | null;
  bottleId: string;
  bottleName: string;
  productName: string;
  productColor: string;
  targetQuantity: number;
  actualQuantity: number;
  headspace: HeadspaceResult;
  notes: string;
}

export interface FillSimulationState {
  fillBottle: Bottle | null;
  /** Portfolio the fill bottle was picked from, if any */
  sourceSeriesId: string | null;
  fillProduct: Product | null;
  targetQuantity: number;
  status: FillSimStatus;
  droppedCount: number;
  insideCount: number;
  elapsedTime: number;
  currentPass: number;
  results: FillSimulationResult | null;
  productBodies: ProductBodyState[];
}

// Store state interface
interface AppState {
  // Bottles
  bottles: Record<string, Bottle>;
  activeBottleId: string | null;
  
  // Lineups
  lineups: Record<string, Lineup>;
  activeLineupId: string | null;
  
  // Bottle Series
  bottleSeries: Record<string, BottleSeries>;
  activeSeriesId: string | null;
  /** Set once this browser has been given the default portfolios. */
  defaultPortfoliosLoaded: boolean;
  
  // Series Comparisons (new)
  seriesComparisons: Record<string, SeriesComparison>;
  activeSeriesComparisonId: string | null;
  
  // Fill Simulation
  fillSimulation: FillSimulationState;
  assessments: HeadspaceAssessment[];
  
  // UI State
  ui: UIState;
  
  // Settings
  settings: AppSettings;
}

// Store actions interface
interface AppActions {
  // Bottle actions
  addBottle: (bottle: Partial<Bottle>) => string;
  updateBottle: (id: string, updates: Partial<Bottle>) => void;
  deleteBottle: (id: string) => void;
  duplicateBottle: (id: string) => string | null;
  setActiveBottle: (id: string | null) => void;
  createBottleFromShape: (shape: BottleShape, targetVolume?: number) => string;
  
  // Lineup actions
  createLineup: (name: string, category?: string) => string;
  updateLineup: (id: string, updates: Partial<Lineup>) => void;
  deleteLineup: (id: string) => void;
  addBottleToLineup: (lineupId: string, bottleId: string) => void;
  removeBottleFromLineup: (lineupId: string, bottleId: string) => void;
  reorderLineup: (lineupId: string, positions: LineupPosition[]) => void;
  updateLineupSettings: (lineupId: string, settings: Partial<LineupSettings>) => void;
  setActiveLineup: (id: string | null) => void;
  
  // UI actions
  toggleSidebar: () => void;
  setActiveTab: (tab: AppTab) => void;
  toggleGrid: () => void;
  toggleMeasurements: () => void;
  setViewMode: (mode: ViewMode) => void;
  setHeroBottle: (id: string | null) => void;
  selectBottle: (id: string, multi?: boolean) => void;
  clearSelection: () => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Settings actions
  updateSettings: (updates: Partial<AppSettings>) => void;
  
  // Bottle Series actions
  createBottleSeries: (name: string, config: GenerationConfig) => string;
  updateBottleSeries: (id: string, updates: Partial<BottleSeries>) => void;
  deleteBottleSeries: (id: string) => void;
  setActiveSeries: (id: string | null) => void;
  updateBottleInSeries: (seriesId: string, bottleIndex: number, updates: Partial<Bottle>) => void;
  batchUpdateBottlesInSeries: (seriesId: string, bottleIndices: number[], updates: Partial<Bottle>) => void;
  regenerateSeries: (seriesId: string, config: GenerationConfig) => void;
  createPortfolio: (name: string) => string;
  addBottleToSeries: (seriesId: string, bottle: Bottle) => string | null;
  removeBottleFromSeries: (seriesId: string, bottleId: string) => void;
  /** Add missing default portfolios; with `replace`, rebuild existing ones from the presets. */
  loadDefaultPortfolios: (replace?: boolean) => void;
  
  // Series Comparison actions
  createSeriesComparison: (series1Id: string, series2Id: string) => string | null;
  updateSeriesComparison: (id: string, updates: Partial<SeriesComparison>) => void;
  deleteSeriesComparison: (id: string) => void;
  setActiveSeriesComparison: (id: string | null) => void;
  
  // Fill Simulation actions
  sendBottleToFill: (bottle: Bottle, seriesId?: string | null) => void;
  saveAssessment: (notes?: string) => string | null;
  deleteAssessment: (id: string) => void;
  setFillProduct: (product: Product) => void;
  setTargetQuantity: (qty: number) => void;
  startFillSimulation: () => void;
  pauseFillSimulation: () => void;
  resetFillSimulation: () => void;
  updateFillSimProgress: (updates: Partial<FillSimulationState>) => void;
  setFillSimResults: (results: FillSimulationResult) => void;
  
  // Utility actions
  getBottlesForLineup: (lineupId: string) => Bottle[];
  recalculateBottleVolume: (id: string) => void;
}

// Combined store type
type Store = AppState & AppActions;

// Initial state
/**
 * Apply edits to a bottle in place. Hand edits to dimensions or shape replace
 * drawing-based geometry, which can't follow parametric changes.
 */
function applyBottleUpdates(bottle: Bottle, updates: Partial<Bottle>) {
  Object.assign(bottle, updates);
  if ((updates.dimensions || updates.shape) && !updates.profile) {
    delete bottle.profile;
  }
  bottle.updatedAt = new Date();
  if (updates.dimensions || updates.shape || updates.profile) {
    bottle.volume = VolumeCalculator.calculate(bottle);
    bottle.surfaceArea = VolumeCalculator.calculateSurfaceArea(bottle);
  }
}

const initialState: AppState = {
  bottles: {},
  activeBottleId: null,
  lineups: {},
  activeLineupId: null,
  bottleSeries: {},
  activeSeriesId: null,
  defaultPortfoliosLoaded: false,
  seriesComparisons: {},
  activeSeriesComparisonId: null,
  fillSimulation: {
    fillBottle: null,
    sourceSeriesId: null,
    fillProduct: null,
    targetQuantity: 50,
    status: 'idle',
    droppedCount: 0,
    insideCount: 0,
    elapsedTime: 0,
    currentPass: 0,
    results: null,
    productBodies: [],
  },
  assessments: [],
  ui: {
    sidebarOpen: true,
    activeTab: 'lineup',
    showGrid: true,
    showMeasurements: true,
    viewMode: '3d',
    selectedBottleIds: [],
    heroBottleId: null,
    isLoading: false,
    error: null,
  },
  settings: {
    units: 'metric',
    defaultCategory: 'pain-relievers',
    autoSave: true,
    theme: 'light',
    showTooltips: true,
    animationsEnabled: true,
  },
};

// Create the store
export const useStore = create<Store>()(
  persist(
    immer((set, get) => ({
      ...initialState,
      
      // Bottle actions
      addBottle: (bottleData) => {
        const id = uuidv4();
        const now = new Date();
        
        const shape = bottleData.shape || 'boston-round';
        const defaultDims = DEFAULT_DIMENSIONS[shape];
        
        const dimensions: BottleDimensions = {
          ...defaultDims,
          ...bottleData.dimensions,
        } as BottleDimensions;
        
        const bottle: Bottle = {
          id,
          name: bottleData.name || `Bottle ${Object.keys(get().bottles).length + 1}`,
          shape,
          dimensions,
          capStyle: bottleData.capStyle || 'screw-cap',
          capColor: bottleData.capColor || '#FFFFFF',
          bodyColor: bottleData.bodyColor || BOTTLE_WHITE,
          material: bottleData.material || 'HDPE',
          opacity: bottleData.opacity ?? 1,
          labelZones: bottleData.labelZones || [],
          volume: 0,
          surfaceArea: 0,
          createdAt: now,
          updatedAt: now,
          isCustom: true,
          presetId: bottleData.presetId,
        };
        
        // Calculate volume
        bottle.volume = VolumeCalculator.calculate(bottle);
        bottle.surfaceArea = VolumeCalculator.calculateSurfaceArea(bottle);
        
        set((state) => {
          state.bottles[id] = bottle;
        });
        
        return id;
      },
      
      updateBottle: (id, updates) => {
        set((state) => {
          if (state.bottles[id]) {
            applyBottleUpdates(state.bottles[id], updates);
          }
        });
      },
      
      deleteBottle: (id) => {
        set((state) => {
          delete state.bottles[id];
          
          // Remove from all lineups
          Object.values(state.lineups).forEach(lineup => {
            lineup.positions = lineup.positions.filter(p => p.bottleId !== id);
          });
          
          // Clear selection if deleted
          state.ui.selectedBottleIds = state.ui.selectedBottleIds.filter(bid => bid !== id);
          if (state.activeBottleId === id) {
            state.activeBottleId = null;
          }
        });
      },
      
      duplicateBottle: (id) => {
        const original = get().bottles[id];
        if (!original) return null;
        
        const newId = get().addBottle({
          ...original,
          name: `${original.name} (Copy)`,
        });
        
        return newId;
      },
      
      setActiveBottle: (id) => {
        set((state) => {
          state.activeBottleId = id;
        });
      },
      
      createBottleFromShape: (shape, targetVolume) => {
        const defaultDims = DEFAULT_DIMENSIONS[shape];
        
        let dimensions: BottleDimensions;
        if (targetVolume) {
          dimensions = VolumeCalculator.estimateDimensionsForVolume(
            targetVolume,
            shape,
            defaultDims
          );
        } else {
          dimensions = { ...defaultDims } as BottleDimensions;
        }
        
        return get().addBottle({
          shape,
          dimensions,
          name: targetVolume ? `${targetVolume}ml ${shape}` : `New ${shape}`,
        });
      },
      
      // Lineup actions
      createLineup: (name, category = 'custom') => {
        const id = uuidv4();
        const now = new Date();
        
        const lineup: Lineup = {
          id,
          name,
          description: '',
          positions: [],
          settings: { ...DEFAULT_LINEUP_SETTINGS },
          shelfWidth: DEFAULT_SHELF_DIMENSIONS.width,
          shelfDepth: DEFAULT_SHELF_DIMENSIONS.depth,
          shelfHeight: DEFAULT_SHELF_DIMENSIONS.height,
          rating: 0,
          notes: '',
          tags: [],
          createdAt: now,
          updatedAt: now,
          category,
        };
        
        set((state) => {
          state.lineups[id] = lineup;
          state.activeLineupId = id;
        });
        
        return id;
      },
      
      updateLineup: (id, updates) => {
        set((state) => {
          if (state.lineups[id]) {
            Object.assign(state.lineups[id], updates);
            state.lineups[id].updatedAt = new Date();
          }
        });
      },
      
      deleteLineup: (id) => {
        set((state) => {
          delete state.lineups[id];
          
          if (state.activeLineupId === id) {
            state.activeLineupId = null;
          }
        });
      },
      
      addBottleToLineup: (lineupId, bottleId) => {
        set((state) => {
          const lineup = state.lineups[lineupId];
          const bottle = state.bottles[bottleId];
          
          if (lineup && bottle) {
            // Check if bottle already in lineup
            if (!lineup.positions.find(p => p.bottleId === bottleId)) {
              // Calculate position
              const existingBottles = lineup.positions.map(p => state.bottles[p.bottleId]).filter(Boolean);
              const totalWidth = existingBottles.reduce((sum, b) => sum + (b?.dimensions.diameter || 0), 0);
              
              lineup.positions.push({
                bottleId,
                x: totalWidth + lineup.settings.spacing * (lineup.positions.length + 1) + bottle.dimensions.diameter / 2,
                y: 0,
                rotation: 0,
                locked: false,
              });
              
              lineup.updatedAt = new Date();
            }
          }
        });
      },
      
      removeBottleFromLineup: (lineupId, bottleId) => {
        set((state) => {
          const lineup = state.lineups[lineupId];
          if (lineup) {
            lineup.positions = lineup.positions.filter(p => p.bottleId !== bottleId);
            lineup.updatedAt = new Date();
          }
        });
      },
      
      reorderLineup: (lineupId, positions) => {
        set((state) => {
          const lineup = state.lineups[lineupId];
          if (lineup) {
            lineup.positions = positions;
            lineup.updatedAt = new Date();
          }
        });
      },
      
      updateLineupSettings: (lineupId, settings) => {
        set((state) => {
          const lineup = state.lineups[lineupId];
          if (lineup) {
            Object.assign(lineup.settings, settings);
            lineup.updatedAt = new Date();
          }
        });
      },
      
      setActiveLineup: (id) => {
        set((state) => {
          state.activeLineupId = id;
        });
      },
      
      // UI actions
      toggleSidebar: () => {
        set((state) => {
          state.ui.sidebarOpen = !state.ui.sidebarOpen;
        });
      },
      
      setActiveTab: (tab) => {
        set((state) => {
          state.ui.activeTab = tab;
          state.ui.heroBottleId = null;
        });
      },
      
      setHeroBottle: (id) => {
        set((state) => {
          state.ui.heroBottleId = id;
        });
      },
      
      toggleGrid: () => {
        set((state) => {
          state.ui.showGrid = !state.ui.showGrid;
        });
      },
      
      toggleMeasurements: () => {
        set((state) => {
          state.ui.showMeasurements = !state.ui.showMeasurements;
        });
      },
      
      setViewMode: (mode) => {
        set((state) => {
          state.ui.viewMode = mode;
        });
      },
      
      selectBottle: (id, multi = false) => {
        set((state) => {
          if (multi) {
            const index = state.ui.selectedBottleIds.indexOf(id);
            if (index === -1) {
              state.ui.selectedBottleIds.push(id);
            } else {
              state.ui.selectedBottleIds.splice(index, 1);
            }
          } else {
            state.ui.selectedBottleIds = [id];
          }
        });
      },
      
      clearSelection: () => {
        set((state) => {
          state.ui.selectedBottleIds = [];
        });
      },
      
      setLoading: (loading) => {
        set((state) => {
          state.ui.isLoading = loading;
        });
      },
      
      setError: (error) => {
        set((state) => {
          state.ui.error = error;
        });
      },
      
      // Settings actions
      updateSettings: (updates) => {
        set((state) => {
          Object.assign(state.settings, updates);
        });
      },
      
      // Bottle Series actions
      createBottleSeries: (name, config) => {
        const id = uuidv4();
        const now = new Date();
        
        const bottles = BottleGenerationService.generateSeries(config, get().bottles);
        
        const series: BottleSeries = {
          id,
          name,
          description: '',
          config,
          bottles,
          createdAt: now,
          updatedAt: now,
          category: '',
        };
        
        set((state) => {
          state.bottleSeries[id] = series;
          state.activeSeriesId = id;
        });
        
        return id;
      },
      
      updateBottleSeries: (id, updates) => {
        set((state) => {
          if (state.bottleSeries[id]) {
            Object.assign(state.bottleSeries[id], updates);
            state.bottleSeries[id].updatedAt = new Date();
          }
        });
      },
      
      deleteBottleSeries: (id) => {
        set((state) => {
          delete state.bottleSeries[id];
          
          // Remove related comparisons
          Object.keys(state.seriesComparisons).forEach(compId => {
            const comp = state.seriesComparisons[compId];
            if (comp.series1Id === id || comp.series2Id === id) {
              delete state.seriesComparisons[compId];
            }
          });
          
          if (state.activeSeriesId === id) {
            state.activeSeriesId = null;
          }
        });
      },
      
      setActiveSeries: (id) => {
        set((state) => {
          state.activeSeriesId = id;
          state.ui.heroBottleId = null;
        });
      },
      
      updateBottleInSeries: (seriesId, bottleIndex, updates) => {
        set((state) => {
          const series = state.bottleSeries[seriesId];
          if (series && series.bottles[bottleIndex]) {
            applyBottleUpdates(series.bottles[bottleIndex], updates);
            series.updatedAt = new Date();
          }
        });
      },
      
      batchUpdateBottlesInSeries: (seriesId, bottleIndices, updates) => {
        set((state) => {
          const series = state.bottleSeries[seriesId];
          if (series) {
            for (const index of bottleIndices) {
              if (series.bottles[index]) {
                applyBottleUpdates(series.bottles[index], updates);
              }
            }
            series.updatedAt = new Date();
          }
        });
      },
      
      regenerateSeries: (seriesId, config) => {
        set((state) => {
          const series = state.bottleSeries[seriesId];
          if (series) {
            const bottles = BottleGenerationService.generateSeries(config, get().bottles);
            series.config = config;
            series.bottles = bottles;
            series.updatedAt = new Date();
          }
        });
      },

      createPortfolio: (name) => {
        const id = uuidv4();
        const now = new Date();
        set((state) => {
          state.bottleSeries[id] = {
            id,
            name,
            description: '',
            config: { ...DEFAULT_GENERATION_CONFIG, bottleCount: 0 },
            bottles: [],
            createdAt: now,
            updatedAt: now,
            category: 'portfolio',
          };
          state.activeSeriesId = id;
          state.ui.heroBottleId = null;
        });
        return id;
      },

      addBottleToSeries: (seriesId, bottle) => {
        if (!get().bottleSeries[seriesId]) return null;
        const id = uuidv4();
        const now = new Date();
        set((state) => {
          const series = state.bottleSeries[seriesId];
          const copy: Bottle = { ...JSON.parse(JSON.stringify(bottle)), id, createdAt: now, updatedAt: now };
          series.bottles.push(copy);
          series.bottles.sort((a, b) => a.volume - b.volume);
          series.updatedAt = now;
        });
        return id;
      },

      removeBottleFromSeries: (seriesId, bottleId) => {
        set((state) => {
          const series = state.bottleSeries[seriesId];
          if (!series) return;
          series.bottles = series.bottles.filter((b) => b.id !== bottleId);
          series.updatedAt = new Date();
          if (state.ui.heroBottleId === bottleId) state.ui.heroBottleId = null;
        });
      },

      loadDefaultPortfolios: (replace = false) => {
        const now = new Date();
        set((state) => {
          for (const preset of DEFAULT_PORTFOLIOS) {
            const existing = Object.values(state.bottleSeries).find((s) => s.name === preset.name);
            if (existing && !replace) continue;
            const bottles = preset
              .build()
              .map((b) => ({ ...JSON.parse(JSON.stringify(b)), id: uuidv4(), createdAt: now, updatedAt: now }))
              .sort((a, b) => a.volume - b.volume);
            if (existing) {
              existing.bottles = bottles;
              existing.description = preset.description;
              existing.updatedAt = now;
            } else {
              const id = uuidv4();
              state.bottleSeries[id] = {
                id,
                name: preset.name,
                description: preset.description,
                config: { ...DEFAULT_GENERATION_CONFIG, bottleCount: 0 },
                bottles,
                createdAt: now,
                updatedAt: now,
                category: 'portfolio',
              };
            }
          }
          state.defaultPortfoliosLoaded = true;
          state.ui.heroBottleId = null;
        });
      },
      
      // Series Comparison actions
      createSeriesComparison: (series1Id, series2Id) => {
        const state = get();
        const series1 = state.bottleSeries[series1Id];
        const series2 = state.bottleSeries[series2Id];
        
        if (!series1 || !series2) return null;
        
        const comparison = ComparisonService.compareSeries(series1, series2);
        
        set((s) => {
          s.seriesComparisons[comparison.id] = comparison;
          s.activeSeriesComparisonId = comparison.id;
        });
        
        return comparison.id;
      },
      
      updateSeriesComparison: (id, updates) => {
        set((state) => {
          if (state.seriesComparisons[id]) {
            Object.assign(state.seriesComparisons[id], updates);
          }
        });
      },
      
      deleteSeriesComparison: (id) => {
        set((state) => {
          delete state.seriesComparisons[id];
          if (state.activeSeriesComparisonId === id) {
            state.activeSeriesComparisonId = null;
          }
        });
      },
      
      setActiveSeriesComparison: (id) => {
        set((state) => {
          state.activeSeriesComparisonId = id;
        });
      },
      
      // Fill Simulation actions
      sendBottleToFill: (bottle, seriesId = null) => {
        set((state) => {
          // Deep copy the bottle
          state.fillSimulation.fillBottle = JSON.parse(JSON.stringify(bottle));
          state.fillSimulation.sourceSeriesId = seriesId;
          state.fillSimulation.status = 'configuring';
          state.fillSimulation.droppedCount = 0;
          state.fillSimulation.insideCount = 0;
          state.fillSimulation.elapsedTime = 0;
          state.fillSimulation.currentPass = 0;
          state.fillSimulation.results = null;
          state.fillSimulation.productBodies = [];
          state.ui.activeTab = 'fill';
        });
      },
      
      setFillProduct: (product) => {
        set((state) => {
          state.fillSimulation.fillProduct = JSON.parse(JSON.stringify(product));
        });
      },
      
      setTargetQuantity: (qty) => {
        set((state) => {
          state.fillSimulation.targetQuantity = Math.max(1, Math.min(500, qty));
        });
      },
      
      startFillSimulation: () => {
        set((state) => {
          state.fillSimulation.status = 'running';
          state.fillSimulation.droppedCount = 0;
          state.fillSimulation.insideCount = 0;
          state.fillSimulation.elapsedTime = 0;
          state.fillSimulation.currentPass = 0;
          state.fillSimulation.results = null;
          state.fillSimulation.productBodies = [];
        });
      },
      
      pauseFillSimulation: () => {
        set((state) => {
          if (state.fillSimulation.status === 'running') {
            state.fillSimulation.status = 'configuring';
          }
        });
      },
      
      resetFillSimulation: () => {
        set((state) => {
          state.fillSimulation.status = state.fillSimulation.fillBottle ? 'configuring' : 'idle';
          state.fillSimulation.droppedCount = 0;
          state.fillSimulation.insideCount = 0;
          state.fillSimulation.elapsedTime = 0;
          state.fillSimulation.currentPass = 0;
          state.fillSimulation.results = null;
          state.fillSimulation.productBodies = [];
        });
      },
      
      updateFillSimProgress: (updates) => {
        set((state) => {
          Object.assign(state.fillSimulation, updates);
        });
      },
      
      setFillSimResults: (results) => {
        set((state) => {
          state.fillSimulation.results = results;
          state.fillSimulation.status = 'complete';
        });
      },

      saveAssessment: (notes = '') => {
        const { fillSimulation: f, bottleSeries } = get();
        if (!f.fillBottle || !f.fillProduct || !f.results?.headspace) return null;
        const id = uuidv4();
        const series = f.sourceSeriesId ? bottleSeries[f.sourceSeriesId] : undefined;
        const assessment: HeadspaceAssessment = {
          id,
          date: new Date().toISOString(),
          seriesId: series?.id ?? null,
          seriesName: series?.name ?? null,
          bottleId: f.fillBottle.id,
          bottleName: f.fillBottle.name,
          productName: f.fillProduct.name,
          productColor: f.fillProduct.color,
          targetQuantity: f.results.targetQuantity,
          actualQuantity: f.results.actualQuantity,
          headspace: { ...f.results.headspace },
          notes,
        };
        set((state) => {
          state.assessments.push(assessment);
        });
        return id;
      },

      deleteAssessment: (id) => {
        set((state) => {
          state.assessments = state.assessments.filter((a) => a.id !== id);
        });
      },
      
      // Utility actions
      getBottlesForLineup: (lineupId) => {
        const state = get();
        const lineup = state.lineups[lineupId];
        if (!lineup) return [];
        
        return lineup.positions
          .map(p => state.bottles[p.bottleId])
          .filter((b): b is Bottle => b !== undefined);
      },
      
      recalculateBottleVolume: (id) => {
        set((state) => {
          const bottle = state.bottles[id];
          if (bottle) {
            bottle.volume = VolumeCalculator.calculate(bottle);
            bottle.surfaceArea = VolumeCalculator.calculateSurfaceArea(bottle);
          }
        });
      },
    })),
    {
      name: 'pack2-storage',
      storage: createJSONStorage(() => localStorage),
      version: 2,
      migrate: (persisted, version) => {
        const state = persisted as Partial<AppState>;
        if (version < 2) {
          // Add preset bottles introduced since the portfolio was saved, keeping the user's own edits
          const pharma = Object.values(state.bottleSeries ?? {}).find((s) => s.name === 'Pharmaceutical Bottles');
          if (pharma) {
            const now = new Date();
            const have = new Set(pharma.bottles.map((b) => b.name));
            const added = buildPharmaceuticalBottles()
              .filter((b) => !have.has(b.name))
              .map((b) => ({ ...JSON.parse(JSON.stringify(b)), id: uuidv4(), createdAt: now, updatedAt: now }));
            if (added.length) {
              pharma.bottles = [...pharma.bottles, ...added].sort((a, b) => a.volume - b.volume);
              pharma.updatedAt = now;
            }
          }
        }
        if (version < 1) {
          // Every bottle shown white; CAD bottles pick up fields added since they were saved
          const presetModels = new Map(
            buildPharmaceuticalBottles().flatMap((b) => (b.model ? [[b.model.url, b.model] as const] : []))
          );
          const refresh = (b: Bottle) => {
            b.bodyColor = BOTTLE_WHITE;
            if (b.model) b.model = { ...b.model, ...presetModels.get(b.model.url) };
          };
          Object.values(state.bottles ?? {}).forEach(refresh);
          Object.values(state.bottleSeries ?? {}).forEach((s) => s.bottles.forEach(refresh));
        }
        return state as AppState;
      },
      partialize: (state) => ({
        bottles: state.bottles,
        lineups: state.lineups,
        bottleSeries: state.bottleSeries,
        defaultPortfoliosLoaded: state.defaultPortfoliosLoaded,
        seriesComparisons: state.seriesComparisons,
        assessments: state.assessments,
        settings: state.settings,
      }),
    }
  )
);

// Selector hooks for common patterns
export const useBottles = () => useStore((state) => state.bottles);
export const useActiveBottle = () => useStore((state) => 
  state.activeBottleId ? state.bottles[state.activeBottleId] : null
);
export const useLineups = () => useStore((state) => state.lineups);
export const useActiveLineup = () => useStore((state) => 
  state.activeLineupId ? state.lineups[state.activeLineupId] : null
);
export const useUI = () => useStore((state) => state.ui);
export const useSettings = () => useStore((state) => state.settings);
export const useBottleSeries = () => useStore((state) => state.bottleSeries);
export const useActiveSeries = () => useStore((state) =>
  state.activeSeriesId ? state.bottleSeries[state.activeSeriesId] : null
);
export const useSeriesComparisons = () => useStore((state) => state.seriesComparisons);
export const useActiveSeriesComparison = () => useStore((state) =>
  state.activeSeriesComparisonId ? state.seriesComparisons[state.activeSeriesComparisonId] : null
);
export const useFillSimulation = () => useStore((state) => state.fillSimulation);

export default useStore;
