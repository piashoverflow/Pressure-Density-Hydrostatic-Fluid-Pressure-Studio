export type Language = 'bn' | 'en';
export type LabModule = 'pressure' | 'density' | 'hydrostatic';

// Module 1: Pressure & Contact Area
export type PressureScenario = 'brick' | 'nail' | 'snowshoe';
export type BrickOrientation = 'flat' | 'side' | 'upright';
export type NailFocus = 'sharp' | 'blunt';
export type ShoeFocus = 'snowshoe' | 'heel';

export interface Module1State {
  scenario: PressureScenario;
  brickOrientation: BrickOrientation;
  nailFocus: NailFocus;
  shoeFocus: ShoeFocus;
  forceN: number; // 5 N to 250 N
  areaCm2: number; // active contact area in cm^2
  customAreaEnabled: boolean;
  showVectors: boolean;
}

export const BRICK_SPECS = {
  massKg: 2.5,
  defaultForceN: 24.5, // 2.5 * 9.8
  lengthCm: 25,
  widthCm: 12,
  heightCm: 7.5,
  areasCm2: {
    flat: 300, // 25 x 12
    side: 187.5, // 25 x 7.5
    upright: 90, // 12 x 7.5
  },
} as const;

export const NAIL_AREAS_CM2 = {
  sharp: 0.002, // 0.2 mm^2 = 0.002 cm^2
  blunt: 0.2, // 20 mm^2 = 0.2 cm^2
} as const;

export const SHOE_AREAS_CM2 = {
  snowshoe: 450, // 450 cm^2
  heel: 1.5, // 1.5 cm^2
} as const;

// Module 2: Density & Buoyancy
export type DensityExperiment = 'comparator' | 'egg';
export type MaterialId = 'cork' | 'ice' | 'water' | 'aluminum' | 'iron' | 'gold' | 'custom';

export interface MaterialSpec {
  id: Exclude<MaterialId, 'custom'>;
  nameBn: string;
  nameEn: string;
  densityKgM3: number;
  color: string;
  accentColor: string;
  strokeColor: string;
  texture: 'cork' | 'ice' | 'water' | 'metal' | 'iron' | 'gold';
}

export const MATERIALS: MaterialSpec[] = [
  {
    id: 'cork',
    nameBn: 'কর্ক (ছিপি)',
    nameEn: 'Cork',
    densityKgM3: 240,
    color: '#d4a373',
    accentColor: '#b07d4c',
    strokeColor: '#8d5b2d',
    texture: 'cork',
  },
  {
    id: 'ice',
    nameBn: 'বরফ',
    nameEn: 'Ice',
    densityKgM3: 917,
    color: '#bae6fd',
    accentColor: '#e0f2fe',
    strokeColor: '#38bdf8',
    texture: 'ice',
  },
  {
    id: 'water',
    nameBn: 'বিশুদ্ধ পানি',
    nameEn: 'Pure Water',
    densityKgM3: 1000,
    color: '#38bdf8',
    accentColor: '#7dd3fc',
    strokeColor: '#0284c7',
    texture: 'water',
  },
  {
    id: 'aluminum',
    nameBn: 'অ্যালুমিনিয়াম',
    nameEn: 'Aluminum',
    densityKgM3: 2700,
    color: '#cbd5e1',
    accentColor: '#f1f5f9',
    strokeColor: '#64748b',
    texture: 'metal',
  },
  {
    id: 'iron',
    nameBn: 'লোহা',
    nameEn: 'Iron',
    densityKgM3: 7870,
    color: '#64748b',
    accentColor: '#94a3b8',
    strokeColor: '#334155',
    texture: 'iron',
  },
  {
    id: 'gold',
    nameBn: 'সোনা',
    nameEn: 'Gold',
    densityKgM3: 19300,
    color: '#f59e0b',
    accentColor: '#fde68a',
    strokeColor: '#b45309',
    texture: 'gold',
  },
];

export const EGG_SPECS = {
  freshDensity: 1030, // kg/m^3
  rottenDensity: 920, // kg/m^3
  minLiquidDensity: 1000, // pure freshwater
  maxLiquidDensity: 1240, // Dead Sea brine
} as const;

export interface Module2State {
  experiment: DensityExperiment;
  selectedMaterial: MaterialId;
  customMassKg: number; // 0.1 to 25 kg
  customVolumeCm3: number; // 200 to 2000 cm^3
  liquidDensityKgM3: number; // 1000 to 1240 kg/m^3
  showParticlesOrCutaway: boolean;
  dropTrigger: number;
}

// Module 3: Hydrostatic Fluid Pressure
export type FluidId = 'kerosene' | 'water' | 'seawater' | 'glycerin' | 'mercury';
export type VesselShape = 'wide' | 'narrow' | 'funnel';
export type SubmersibleObjectId = 'can' | 'bottle' | 'balloon';

export interface FluidSpec {
  id: FluidId;
  nameBn: string;
  nameEn: string;
  densityKgM3: number;
  fillTop: string;
  fillBottom: string;
  surfaceColor: string;
  jetColor: string;
  lineColor: string;
}

export const FLUIDS: FluidSpec[] = [
  {
    id: 'kerosene',
    nameBn: 'কেরোসিন',
    nameEn: 'Kerosene',
    densityKgM3: 800,
    fillTop: 'rgba(254, 240, 138, 0.52)',
    fillBottom: 'rgba(234, 179, 8, 0.72)',
    surfaceColor: '#ca8a04',
    jetColor: '#eab308',
    lineColor: '#d97706',
  },
  {
    id: 'water',
    nameBn: 'বিশুদ্ধ পানি',
    nameEn: 'Pure Water',
    densityKgM3: 1000,
    fillTop: 'rgba(125, 211, 252, 0.50)',
    fillBottom: 'rgba(2, 132, 199, 0.74)',
    surfaceColor: '#0284c7',
    jetColor: '#0ea5e9',
    lineColor: '#0284c7',
  },
  {
    id: 'seawater',
    nameBn: 'সমুদ্রের পানি',
    nameEn: 'Sea Water',
    densityKgM3: 1025,
    fillTop: 'rgba(94, 234, 212, 0.50)',
    fillBottom: 'rgba(13, 148, 136, 0.76)',
    surfaceColor: '#0d9488',
    jetColor: '#14b8a6',
    lineColor: '#0f766e',
  },
  {
    id: 'glycerin',
    nameBn: 'গ্লিসারিন',
    nameEn: 'Glycerin',
    densityKgM3: 1260,
    fillTop: 'rgba(196, 181, 253, 0.48)',
    fillBottom: 'rgba(124, 58, 237, 0.68)',
    surfaceColor: '#7c3aed',
    jetColor: '#8b5cf6',
    lineColor: '#6d28d9',
  },
  {
    id: 'mercury',
    nameBn: 'পারদ (মার্কারি)',
    nameEn: 'Mercury',
    densityKgM3: 13600,
    fillTop: 'rgba(148, 163, 184, 0.80)',
    fillBottom: 'rgba(51, 65, 85, 0.94)',
    surfaceColor: '#475569',
    jetColor: '#64748b',
    lineColor: '#334155',
  },
];

export interface Module3State {
  fluidId: FluidId;
  vesselShape: VesselShape;
  submersibleObject: SubmersibleObjectId;
  tankHeightM: number; // 2 to 10 m
  probeDepthM: number; // 0 to tankHeightM
  probeXNorm: number; // 0.15 to 0.85 normalized horizontal position inside vessel
  nozzlesOpen: [boolean, boolean, boolean]; // [upper, middle, lower]
  includeAtmosphere: boolean; // Gauge vs Absolute Pressure
}

export const GRAVITY = 9.8; // m/s^2
export const P_ATM_PA = 101325; // Pa (101.325 kPa)

export const DEFAULT_MODULE1: Module1State = {
  scenario: 'brick',
  brickOrientation: 'flat',
  nailFocus: 'sharp',
  shoeFocus: 'snowshoe',
  forceN: 24.5,
  areaCm2: 300,
  customAreaEnabled: false,
  showVectors: true,
};

export const DEFAULT_MODULE2: Module2State = {
  experiment: 'comparator',
  selectedMaterial: 'iron',
  customMassKg: 4.5,
  customVolumeCm3: 1000,
  liquidDensityKgM3: 1000,
  showParticlesOrCutaway: true,
  dropTrigger: 0,
};

export const DEFAULT_MODULE3: Module3State = {
  fluidId: 'water',
  vesselShape: 'wide',
  submersibleObject: 'can',
  tankHeightM: 8.5,
  probeDepthM: 5.5,
  probeXNorm: 0.5,
  nozzlesOpen: [true, true, true],
  includeAtmosphere: false,
};

export function formatPressure(pa: number): { value: string; unit: string; kpa: string } {
  const kpa = pa / 1000;
  if (pa >= 1_000_000) {
    return {
      value: (pa / 1_000_000).toFixed(2),
      unit: 'MPa',
      kpa: kpa.toLocaleString('en-US', { maximumFractionDigits: 1 }),
    };
  }
  if (pa >= 10_000) {
    return {
      value: kpa.toFixed(2),
      unit: 'kPa',
      kpa: kpa.toFixed(2),
    };
  }
  return {
    value: pa.toFixed(1),
    unit: 'Pa',
    kpa: kpa.toFixed(3),
  };
}

export function getActiveModule1AreaCm2(state: Module1State): number {
  if (state.customAreaEnabled) {
    return state.areaCm2;
  }
  if (state.scenario === 'brick') {
    return BRICK_SPECS.areasCm2[state.brickOrientation];
  }
  if (state.scenario === 'nail') {
    return NAIL_AREAS_CM2[state.nailFocus];
  }
  return SHOE_AREAS_CM2[state.shoeFocus];
}
