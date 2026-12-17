import React from 'react';
import {
  BrickOrientation,
  BRICK_SPECS,
  EGG_SPECS,
  FLUIDS,
  LabModule,
  Language,
  MATERIALS,
  Module1State,
  Module2State,
  Module3State,
  NAIL_AREAS_CM2,
  PressureScenario,
  SHOE_AREAS_CM2,
  SubmersibleObjectId,
  VesselShape,
  getActiveModule1AreaCm2,
} from '../types/physics';
import { t } from '../i18n/translations';
import { GreenSlider } from './GreenSlider';
import { RotateCcw } from 'lucide-react';

interface LeftSidebarProps {
  activeModule: LabModule;
  lang: Language;
  m1: Module1State;
  m2: Module2State;
  m3: Module3State;
  onChangeM1: (patch: Partial<Module1State>) => void;
  onChangeM2: (patch: Partial<Module2State>) => void;
  onChangeM3: (patch: Partial<Module3State>) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  activeModule,
  lang,
  m1,
  m2,
  m3,
  onChangeM1,
  onChangeM2,
  onChangeM3,
}) => {
  const tr = t(lang);

  const renderModule1Controls = () => {
    const activeAreaCm2 = getActiveModule1AreaCm2(m1);
    const scenarios: PressureScenario[] = ['brick', 'nail', 'snowshoe'];
    const brickOrients: BrickOrientation[] = ['flat', 'side', 'upright'];

    return (
      <div className="divide-y divide-sky-100">
        {/* Scenario Switcher */}
        <div className="pb-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m1.scenarioLabel}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {scenarios.map((sc) => {
              const active = m1.scenario === sc;
              return (
                <button
                  key={sc}
                  type="button"
                  onClick={() => {
                    const defaultArea =
                      sc === 'brick'
                        ? BRICK_SPECS.areasCm2[m1.brickOrientation]
                        : sc === 'nail'
                          ? NAIL_AREAS_CM2[m1.nailFocus]
                          : SHOE_AREAS_CM2[m1.shoeFocus];
                    onChangeM1({
                      scenario: sc,
                      areaCm2: defaultArea,
                      customAreaEnabled: false,
                    });
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer border ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-sky-50/70 text-slate-800 border-sky-200 hover:bg-sky-100/80'
                  }`}
                >
                  {tr.m1.scenarios[sc]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Orientation / Focus Selector */}
        <div className="py-4 space-y-2.5">
          {m1.scenario === 'brick' && (
            <>
              <div className="text-xs font-bold text-slate-600">{tr.m1.brickOrientLabel}</div>
              <div className="grid grid-cols-1 gap-1.5">
                {brickOrients.map((ori) => {
                  const active = !m1.customAreaEnabled && m1.brickOrientation === ori;
                  return (
                    <button
                      key={ori}
                      type="button"
                      onClick={() =>
                        onChangeM1({
                          brickOrientation: ori,
                          areaCm2: BRICK_SPECS.areasCm2[ori],
                          customAreaEnabled: false,
                        })
                      }
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-sky-100 text-slate-950 border-sky-400'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      <span>{tr.m1.brickOrients[ori]}</span>
                      <span className="font-mono-num text-xs text-emerald-700">
                        {(BRICK_SPECS.areasCm2.flat / BRICK_SPECS.areasCm2[ori]).toFixed(2)}×
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {m1.scenario === 'nail' && (
            <>
              <div className="text-xs font-bold text-slate-600">{tr.m1.nailFocusLabel}</div>
              <div className="grid grid-cols-2 gap-2">
                {(['sharp', 'blunt'] as const).map((focus) => {
                  const active = !m1.customAreaEnabled && m1.nailFocus === focus;
                  return (
                    <button
                      key={focus}
                      type="button"
                      onClick={() =>
                        onChangeM1({
                          nailFocus: focus,
                          areaCm2: NAIL_AREAS_CM2[focus],
                          customAreaEnabled: false,
                        })
                      }
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-sky-100 text-slate-950 border-sky-400'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      {tr.m1.nailFocuses[focus]}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {m1.scenario === 'snowshoe' && (
            <>
              <div className="text-xs font-bold text-slate-600">{tr.m1.shoeFocusLabel}</div>
              <div className="grid grid-cols-2 gap-2">
                {(['snowshoe', 'heel'] as const).map((focus) => {
                  const active = !m1.customAreaEnabled && m1.shoeFocus === focus;
                  return (
                    <button
                      key={focus}
                      type="button"
                      onClick={() =>
                        onChangeM1({
                          shoeFocus: focus,
                          areaCm2: SHOE_AREAS_CM2[focus],
                          customAreaEnabled: false,
                        })
                      }
                      className={`px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-sky-100 text-slate-950 border-sky-400'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      {tr.m1.shoeFocuses[focus]}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Progressive Deep-Green Sliders */}
        <div className="py-4 space-y-5">
          <GreenSlider
            id="m1-force"
            label={tr.m1.forceLabel}
            value={m1.forceN}
            min={5}
            max={250}
            step={0.5}
            unit="N"
            displayValue={m1.forceN.toFixed(1)}
            minLabel="5 N"
            maxLabel="250 N"
            onChange={(val) => onChangeM1({ forceN: val })}
          />

          <div className="space-y-3">
            <label className="flex items-center gap-2.5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={m1.customAreaEnabled}
                onChange={(e) =>
                  onChangeM1({
                    customAreaEnabled: e.target.checked,
                    areaCm2: e.target.checked
                      ? Math.max(10, Math.min(450, Math.round(activeAreaCm2)))
                      : activeAreaCm2,
                  })
                }
                className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-700">{tr.m1.customAreaToggle}</span>
            </label>

            <GreenSlider
              id="m1-area"
              label={tr.m1.areaLabel}
              value={m1.customAreaEnabled ? m1.areaCm2 : Math.min(450, Math.max(10, activeAreaCm2))}
              min={10}
              max={450}
              step={5}
              unit="cm²"
              displayValue={
                activeAreaCm2 < 1 ? activeAreaCm2.toFixed(3) : activeAreaCm2.toFixed(1)
              }
              disabled={!m1.customAreaEnabled}
              minLabel="10 cm²"
              maxLabel="450 cm²"
              onChange={(val) => onChangeM1({ areaCm2: val, customAreaEnabled: true })}
            />
          </div>
        </div>

        {/* Display Options */}
        <div className="pt-4">
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={m1.showVectors}
              onChange={(e) => onChangeM1({ showVectors: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            <span className="text-[13px] font-semibold text-slate-800">{tr.m1.showVectors}</span>
          </label>
        </div>
      </div>
    );
  };

  const renderModule2Controls = () => {
    return (
      <div className="divide-y divide-sky-100">
        {/* Experiment Switcher */}
        <div className="pb-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m2.expLabel}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {(['comparator', 'egg'] as const).map((exp) => {
              const active = m2.experiment === exp;
              return (
                <button
                  key={exp}
                  type="button"
                  onClick={() => onChangeM2({ experiment: exp })}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer border ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-sky-50/70 text-slate-800 border-sky-200 hover:bg-sky-100/80'
                  }`}
                >
                  {tr.m2.experiments[exp]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Experiment-Specific Controls */}
        {m2.experiment === 'comparator' ? (
          <>
            <div className="py-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-600">{tr.m2.materialLabel}</div>
              <div className="grid grid-cols-2 gap-1.5">
                {MATERIALS.map((mat) => {
                  const active = m2.selectedMaterial === mat.id;
                  return (
                    <button
                      key={mat.id}
                      type="button"
                      onClick={() => onChangeM2({ selectedMaterial: mat.id })}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                        active
                          ? 'bg-sky-100 text-slate-950 border-sky-400'
                          : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                      }`}
                    >
                      <span className="truncate">{lang === 'bn' ? mat.nameBn : mat.nameEn}</span>
                      <span className="font-mono-num text-[10px] text-slate-500 ml-1 shrink-0">
                        {mat.densityKgM3}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => onChangeM2({ selectedMaterial: 'custom' })}
                  className={`col-span-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                    m2.selectedMaterial === 'custom'
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-500'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {tr.m2.customMaterial}
                </button>
              </div>
            </div>

            <div className="py-4 space-y-4">
              <GreenSlider
                id="m2-mass"
                label={tr.m2.massLabel}
                value={
                  m2.selectedMaterial === 'custom'
                    ? m2.customMassKg
                    : (MATERIALS.find((m) => m.id === m2.selectedMaterial)?.densityKgM3 ?? 1000) *
                      0.001
                }
                min={0.2}
                max={20}
                step={0.1}
                unit="kg"
                displayValue={(m2.selectedMaterial === 'custom'
                  ? m2.customMassKg
                  : (MATERIALS.find((m) => m.id === m2.selectedMaterial)?.densityKgM3 ?? 1000) *
                    0.001
                ).toFixed(2)}
                minLabel="0.2 kg"
                maxLabel="20 kg"
                onChange={(val) => onChangeM2({ selectedMaterial: 'custom', customMassKg: val })}
              />

              <GreenSlider
                id="m2-volume"
                label={tr.m2.volumeLabel}
                value={m2.selectedMaterial === 'custom' ? m2.customVolumeCm3 : 1000}
                min={200}
                max={2000}
                step={50}
                unit="cm³"
                minLabel="200 cm³"
                maxLabel="2000 cm³"
                onChange={(val) =>
                  onChangeM2({ selectedMaterial: 'custom', customVolumeCm3: val })
                }
              />
            </div>
          </>
        ) : (
          <div className="py-4 space-y-4">
            <GreenSlider
              id="m2-salinity"
              label={tr.m2.salinityLabel}
              value={m2.liquidDensityKgM3}
              min={EGG_SPECS.minLiquidDensity}
              max={EGG_SPECS.maxLiquidDensity}
              step={2}
              unit="kg/m³"
              minLabel="1000 (Pure)"
              maxLabel="1240 (Dead Sea)"
              onChange={(val) => onChangeM2({ liquidDensityKgM3: val })}
            />

            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: tr.m2.salinityPresets.fresh, val: 1000 },
                { label: tr.m2.salinityPresets.sea, val: 1030 },
                { label: tr.m2.salinityPresets.deadSea, val: 1240 },
              ].map((preset) => (
                <button
                  key={preset.val}
                  type="button"
                  onClick={() => onChangeM2({ liquidDensityKgM3: preset.val })}
                  className={`px-2 py-2 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer border ${
                    Math.abs(m2.liquidDensityKgM3 - preset.val) <= 3
                      ? 'bg-sky-100 text-slate-950 border-sky-400'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onChangeM2({ dropTrigger: m2.dropTrigger + 1 })}
              className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[13px] font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{tr.m2.dropEggs}</span>
            </button>
          </div>
        )}

        {/* Shared Liquid Reference (for comparator float/sink preview) & Visual Toggle */}
        <div className="pt-4 space-y-3">
          {m2.experiment === 'comparator' && (
            <GreenSlider
              id="m2-ref-liq"
              label={tr.m2.salinityLabel}
              value={m2.liquidDensityKgM3}
              min={800}
              max={1260}
              step={10}
              unit="kg/m³"
              minLabel="800"
              maxLabel="1260"
              onChange={(val) => onChangeM2({ liquidDensityKgM3: val })}
            />
          )}
          <label className="flex items-center gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={m2.showParticlesOrCutaway}
              onChange={(e) => onChangeM2({ showParticlesOrCutaway: e.target.checked })}
              className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
            />
            <span className="text-xs font-semibold text-slate-800">{tr.m2.showParticles}</span>
          </label>
        </div>
      </div>
    );
  };

  const renderModule3Controls = () => {
    const shapes: VesselShape[] = ['wide', 'narrow', 'funnel'];
    const objects: SubmersibleObjectId[] = ['can', 'bottle', 'balloon'];

    return (
      <div className="divide-y divide-sky-100">
        {/* Submersible Crushable Object Selector */}
        <div className="pb-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m3.objectLabel}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {objects.map((obj) => {
              const active = m3.submersibleObject === obj;
              return (
                <button
                  key={obj}
                  type="button"
                  onClick={() => onChangeM3({ submersibleObject: obj })}
                  className={`px-2 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border text-center ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                      : 'bg-sky-50/70 text-slate-800 border-sky-200 hover:bg-sky-100/80'
                  }`}
                >
                  {tr.m3.objects[obj]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Liquid Selector */}
        <div className="py-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m3.fluidLabel}</div>
          <div className="grid grid-cols-1 gap-1.5">
            {FLUIDS.map((fl) => {
              const active = m3.fluidId === fl.id;
              return (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => onChangeM3({ fluidId: fl.id })}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-[13px] font-semibold transition-colors cursor-pointer border ${
                    active
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-sky-50/60 text-slate-800 border-sky-200 hover:bg-sky-100/80'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-sm border border-slate-900/20 shrink-0"
                      style={{ backgroundColor: fl.jetColor }}
                    />
                    <span>{lang === 'bn' ? fl.nameBn : fl.nameEn}</span>
                  </span>
                  <span
                    className={`font-mono-num text-xs ${active ? 'text-emerald-50' : 'text-slate-500'}`}
                  >
                    {fl.densityKgM3} kg/m³
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pascal's Vases Shape Toggle */}
        <div className="py-4 space-y-2.5">
          <div className="text-xs font-bold text-slate-600">{tr.m3.vesselLabel}</div>
          <div className="grid grid-cols-3 gap-1.5">
            {shapes.map((sh) => {
              const active = m3.vesselShape === sh;
              return (
                <button
                  key={sh}
                  type="button"
                  onClick={() => onChangeM3({ vesselShape: sh })}
                  className={`px-2 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer border text-center ${
                    active
                      ? 'bg-sky-100 text-slate-950 border-sky-400'
                      : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                  }`}
                >
                  {tr.m3.vessels[sh]}
                </button>
              );
            })}
          </div>
        </div>

        {/* Depth & Height Sliders */}
        <div className="py-4 space-y-4">
          <GreenSlider
            id="m3-height"
            label={tr.m3.tankHeightLabel}
            value={m3.tankHeightM}
            min={2}
            max={10}
            step={0.5}
            unit="m"
            displayValue={m3.tankHeightM.toFixed(1)}
            minLabel="2.0 m"
            maxLabel="10.0 m"
            onChange={(val) =>
              onChangeM3({
                tankHeightM: val,
                probeDepthM: Math.min(m3.probeDepthM, val),
              })
            }
          />

          <GreenSlider
            id="m3-depth"
            label={tr.m3.probeDepthLabel}
            value={m3.probeDepthM}
            min={0}
            max={m3.tankHeightM}
            step={0.1}
            unit="m"
            displayValue={m3.probeDepthM.toFixed(2)}
            minLabel="0.0 m"
            maxLabel={`${m3.tankHeightM.toFixed(1)} m`}
            onChange={(val) => onChangeM3({ probeDepthM: val })}
          />
        </div>

        {/* Nozzle Checkboxes & Gauge vs Absolute Toggle */}
        <div className="pt-4 space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-600">{tr.m3.nozzlesLabel}</div>
            <div className="space-y-1.5">
              {([0, 1, 2] as const).map((idx) => {
                const fracs = [0.25, 0.55, 0.85];
                const dM = (m3.tankHeightM * fracs[idx]).toFixed(1);
                return (
                  <label
                    key={idx}
                    className="flex items-center justify-between py-1 cursor-pointer select-none"
                  >
                    <span className="flex items-center gap-2.5 text-[13px] font-semibold text-slate-800">
                      <input
                        type="checkbox"
                        checked={m3.nozzlesOpen[idx]}
                        onChange={(e) => {
                          const next: [boolean, boolean, boolean] = [...m3.nozzlesOpen];
                          next[idx] = e.target.checked;
                          onChangeM3({ nozzlesOpen: next });
                        }}
                        className="w-4 h-4 rounded accent-emerald-600 cursor-pointer"
                      />
                      <span>{tr.m3.nozzleNames[idx]}</span>
                    </span>
                    <span className="font-mono-num text-xs text-slate-500">{dM} m</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-slate-600">{tr.m3.pressureModeLabel}</div>
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-sky-50 rounded-xl border border-sky-200">
              <button
                type="button"
                onClick={() => onChangeM3({ includeAtmosphere: false })}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  !m3.includeAtmosphere
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr.m3.gaugeMode}
              </button>
              <button
                type="button"
                onClick={() => onChangeM3({ includeAtmosphere: true })}
                className={`px-2 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  m3.includeAtmosphere
                    ? 'bg-white text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tr.m3.absoluteMode}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <aside className="w-full lg:w-[340px] lg:shrink-0 bg-white/95 backdrop-blur-sm border border-sky-200 shadow-sm rounded-2xl p-5 flex flex-col lg:max-h-[calc(100vh-116px)] lg:overflow-y-auto studio-scroll">
      <div className="mb-4 pb-3 border-b border-sky-100">
        <h2 className="font-display text-sm font-bold text-slate-950">{tr.controlsTitle}</h2>
        <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
          {activeModule === 'pressure'
            ? tr.m1.subtitle
            : activeModule === 'density'
              ? tr.m2.subtitle
              : tr.m3.subtitle}
        </p>
      </div>

      {activeModule === 'pressure' && renderModule1Controls()}
      {activeModule === 'density' && renderModule2Controls()}
      {activeModule === 'hydrostatic' && renderModule3Controls()}
    </aside>
  );
};
