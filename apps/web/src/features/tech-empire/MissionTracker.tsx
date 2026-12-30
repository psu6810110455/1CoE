import type { TechEmpireV1 } from '@1coe/shared';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import { useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
import { useTechEmpireStore } from './store';

interface MissionTrackerProps {
  snapshot: TechEmpireV1.Snapshot;
}

export function MissionTracker({ snapshot }: MissionTrackerProps) {
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const defenses = useCampusLivingStore((s) => s.defenses);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  // Collapsed by default so the quest tracker never blocks buildings on the map
  const [open, setOpen] = useState(false);

  const missions = [
    {
      id: 'm-defense',
      title: 'วางอุปกรณ์ป้องกันภัยพิบัติ',
      done: defenses.length >= 1 || snapshot.activeEvents.length === 0,
    },
    {
      id: 'm-build',
      title: `ขยายแคมปัสครบ 5 อาคาร (${snapshot.city.buildings.length}/5)`,
      done: snapshot.city.buildings.length >= 5,
    },
    {
      id: 'm-tech',
      title: `ปลดล็อกเทคโนโลยี 2 รายการ (${snapshot.city.research.unlockedTechIds.length}/2)`,
      done: snapshot.city.research.unlockedTechIds.length >= 2,
    },
    {
      id: 'm-upgrade',
      title: 'อัปเกรดอาคารใดก็ได้สู่ Lv.2',
      done: snapshot.city.buildings.some((b) => b.level >= 2),
    },
  ];

  const completed = missions.filter((m) => m.done).length;

  return (
    <div
      className={`px-ui-root absolute left-3 z-40 transition-all ${
        dayPhase !== 'day' ? 'top-12' : 'top-3'
      }`}
    >
      {/* Compact Quest Tracker Chip */}
      <button
        type="button"
        onClick={() => {
          playPixelSfx('click', sfxEnabled);
          setOpen((v) => !v);
        }}
        className="px-panel-dark flex items-center gap-2 !border-[6px] !px-2.5 !py-1 text-left text-xs font-bold text-white shadow-[2px_2px_0_#142233]"
      >
        <PixelIcon name={completed === missions.length ? 'ico_check' : 'ico_trophy'} size={15} />
        <span>ภารกิจ</span>
        <span className="px-font-num bg-[#142233] px-1.5 py-0.5 text-[11px] font-bold text-[#4ADE80]">
          {completed}/{missions.length}
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#9EB0C4]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#9EB0C4]" />
        )}
      </button>

      {/* Expandable Quest Checklist */}
      {open && (
        <div className="px-panel-light mt-1.5 w-64 !border-[8px] !p-2 shadow-[3px_3px_0_#142233]">
          <ul className="space-y-1.5 text-[11px]">
            {missions.map((m) => (
              <li
                key={m.id}
                className={`flex items-start gap-2 leading-snug ${
                  m.done ? 'text-[#64748B] line-through' : 'font-bold text-[#142233]'
                }`}
              >
                <PixelIcon
                  name={m.done ? 'ico_check' : 'ico_checkbox_empty'}
                  size={15}
                  className="mt-0.5"
                />
                <span>{m.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
