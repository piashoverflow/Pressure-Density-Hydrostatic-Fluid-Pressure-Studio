import { useState } from 'react';
import {
  BRICK_SPECS,
  DEFAULT_MODULE1,
  DEFAULT_MODULE2,
  DEFAULT_MODULE3,
  LabModule,
  Language,
  Module1State,
  Module2State,
  Module3State,
  NAIL_AREAS_CM2,
  SHOE_AREAS_CM2,
} from './types/physics';
import { t } from './i18n/translations';
import { LeftSidebar } from './components/LeftSidebar';
import { RightTelemetry } from './components/RightTelemetry';
import { Module1Canvas } from './components/Module1Canvas';
import { Module2Canvas } from './components/Module2Canvas';
import { Module3Canvas } from './components/Module3Canvas';
import { Languages, RotateCcw } from 'lucide-react';

export default function App() {
  const [lang, setLang] = useState<Language>('bn');
  const [activeModule, setActiveModule] = useState<LabModule>('pressure');

  const [m1, setM1] = useState<Module1State>(DEFAULT_MODULE1);
  const [m2, setM2] = useState<Module2State>(DEFAULT_MODULE2);
  const [m3, setM3] = useState<Module3State>(DEFAULT_MODULE3);

  const tr = t(lang);

  const handleReset = () => {
    if (activeModule === 'pressure') {
      setM1(DEFAULT_MODULE1);
    } else if (activeModule === 'density') {
      setM2({ ...DEFAULT_MODULE2, dropTrigger: m2.dropTrigger + 1 });
    } else {
      setM3(DEFAULT_MODULE3);
    }
  };

  const modules: { id: LabModule; label: string }[] = [
    { id: 'pressure', label: tr.tabs.pressure },
    { id: 'density', label: tr.tabs.density },
    { id: 'hydrostatic', label: tr.tabs.hydrostatic },
  ];

  return (
    <div className="min-h-screen bg-sky-50 text-slate-950 flex flex-col">
      {/* Top Navigation & Branding Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-sky-200 px-4 lg:px-6 py-3">
        <div className="max-w-[1680px] mx-auto flex flex-wrap xl:flex-nowrap items-center justify-between gap-3">
          {/* Left: Dynamic Studio Title */}
          <h1 className="font-display text-base lg:text-lg font-extrabold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            {tr.studioTitle}
          </h1>

          {/* Center: 3 Interactive Lab Mode Tabs (Pill Navigation) */}
          <nav
            aria-label="Physics Lab Modules"
            className="order-3 xl:order-2 w-full xl:w-auto flex items-center justify-center gap-1 p-1 bg-sky-50 border border-sky-200 rounded-full overflow-x-auto"
          >
            {modules.map((mod) => {
              const active = activeModule === mod.id;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => setActiveModule(mod.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs sm:text-[13px] font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-950 hover:bg-sky-100/80'
                  }`}
                >
                  {mod.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Language Switcher, Reset Button, and Bold Red Institution Badge */}
          <div className="order-2 xl:order-3 flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-sky-50 hover:bg-sky-100 text-slate-900 border border-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5 text-sky-700" />
              <span>{tr.langToggle}</span>
            </button>

            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-white hover:bg-slate-50 text-slate-800 border border-sky-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-600" />
              <span>{tr.reset}</span>
            </button>

            <span className="bg-rose-50 border border-rose-300 text-rose-600 font-extrabold px-3 py-1 rounded-full text-sm whitespace-nowrap shrink-0">
              উদ্ভাস
            </span>
          </div>
        </div>
      </header>

      {/* Global 3-Column Scientific Studio Dashboard */}
      <main className="flex-1 max-w-[1680px] w-full mx-auto px-4 lg:px-6 py-4 flex flex-col lg:flex-row gap-4 items-stretch">
        {/* Left Vertical Control Dock (340px) */}
        <LeftSidebar
          activeModule={activeModule}
          lang={lang}
          m1={m1}
          m2={m2}
          m3={m3}
          onChangeM1={(patch) => setM1((prev) => ({ ...prev, ...patch }))}
          onChangeM2={(patch) => setM2((prev) => ({ ...prev, ...patch }))}
          onChangeM3={(patch) => setM3((prev) => ({ ...prev, ...patch }))}
        />

        {/* Center Interactive 60 FPS Canvas Stage (Flexible Width) */}
        <section
          aria-label="Interactive Physics Simulation Stage"
          className="flex-1 min-w-0 flex flex-col lg:h-[calc(100vh-116px)]"
        >
          {activeModule === 'pressure' && (
            <Module1Canvas
              state={m1}
              lang={lang}
              onSelectBrickOrientation={(ori) =>
                setM1((prev) => ({
                  ...prev,
                  brickOrientation: ori,
                  areaCm2: BRICK_SPECS.areasCm2[ori],
                  customAreaEnabled: false,
                }))
              }
              onSelectNailFocus={(focus) =>
                setM1((prev) => ({
                  ...prev,
                  nailFocus: focus,
                  areaCm2: NAIL_AREAS_CM2[focus],
                  customAreaEnabled: false,
                }))
              }
              onSelectShoeFocus={(focus) =>
                setM1((prev) => ({
                  ...prev,
                  shoeFocus: focus,
                  areaCm2: SHOE_AREAS_CM2[focus],
                  customAreaEnabled: false,
                }))
              }
            />
          )}

          {activeModule === 'density' && (
            <Module2Canvas
              state={m2}
              lang={lang}
              onSelectMaterial={(id) =>
                setM2((prev) => ({
                  ...prev,
                  selectedMaterial: id,
                }))
              }
              onTriggerDrop={() =>
                setM2((prev) => ({
                  ...prev,
                  dropTrigger: prev.dropTrigger + 1,
                }))
              }
            />
          )}

          {activeModule === 'hydrostatic' && (
            <Module3Canvas
              state={m3}
              lang={lang}
              onUpdateProbe={(depthM, xNorm) =>
                setM3((prev) => ({
                  ...prev,
                  probeDepthM: depthM,
                  probeXNorm: xNorm,
                }))
              }
              onToggleNozzle={(index) =>
                setM3((prev) => {
                  const next: [boolean, boolean, boolean] = [...prev.nozzlesOpen];
                  next[index] = !next[index];
                  return { ...prev, nozzlesOpen: next };
                })
              }
            />
          )}
        </section>

        {/* Right Telemetry Panel (330px) */}
        <RightTelemetry
          activeModule={activeModule}
          lang={lang}
          m1={m1}
          m2={m2}
          m3={m3}
        />
      </main>
    </div>
  );
}
