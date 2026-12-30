import type { TechEmpireV1 } from '@1coe/shared';
import { CheckCircle2, ChevronDown, ChevronUp, Circle, Target } from 'lucide-react';
import { useState } from 'react';
import { useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { useTechEmpireStore } from './store';

interface MissionTrackerProps {
  snapshot: TechEmpireV1.Snapshot;
}

export function MissionTracker({ snapshot }: MissionTrackerProps) {
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const defenses = useCampusLivingStore((s) => s.defenses);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);
  const [open, setOpen] = useState(true);

  const missions = [
    {
      id: 'm-defense',
      title: 'สกัดคลื่นสึนามิ / วางอุปกรณ์ป้องกัน',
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
      className={`pt-panel absolute left-3 z-40 w-60 bg-white/96 transition-all ${
        dayPhase !== 'day' ? 'top-12' : 'top-3'
      }`}
    >
      <button
        type="button"
        onClick={() => {
          playPixelSfx('click', sfxEnabled);
          setOpen((v) => !v);
        }}
        className="flex w-full items-center justify-between px-2.5 py-1.5 text-left"
      >
        <span className="inline-flex items-center gap-1.5 font-mono-num text-[11px] font-black text-[#0F2942]">
          <Target className="h-3.5 w-3.5 text-[#1D4ED8]" />
          <span>ภารกิจแคมปัส</span>
          <span className="border border-[#E2E8F0] bg-[#F8FAFC] px-1 text-[10px] text-[#10B981]">
            {completed}/{missions.length}
          </span>
        </span>
        {open ? (
          <ChevronUp className="h-3.5 w-3.5 text-[#64748B]" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
        )}
      </button>

      {open && (
        <ul className="space-y-1 border-t border-[#E2E8F0] px-2.5 py-2 text-[11px]">
          {missions.map((m) => (
            <li
              key={m.id}
              className={`flex items-start gap-1.5 leading-snug ${
                m.done ? 'text-[#64748B] line-through' : 'font-semibold text-[#0F2942]'
              }`}
            >
              {m.done ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#10B981]" />
              ) : (
                <Circle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
              )}
              <span>{m.title}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
