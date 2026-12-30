import type { TechEmpireV1 } from '@1coe/shared';
import { CheckCircle2, FlaskConical, Lock, Sparkles } from 'lucide-react';
import { playPixelSfx } from './pixelAudio';
import { useTechEmpireStore } from './store';

interface ResearchPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

const BRANCH_COLORS: Record<TechEmpireV1.Research['catalog'][number]['branch'], string> = {
  hardware: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#1D4ED8]',
  software: 'bg-[#F5F3FF] text-[#4F46E5] border-[#4F46E5]',
  cloud: 'bg-[#ECFEFF] text-[#0E7490] border-[#06B6D4]',
  resources: 'bg-[#FFFBEB] text-[#B45309] border-[#F59E0B]',
};

export function ResearchPanel({ snapshot }: ResearchPanelProps) {
  const startResearch = useTechEmpireStore((s) => s.startResearch);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const { research, company } = snapshot.city;
  const unlockedSet = new Set(research.unlockedTechIds);
  const rp = company.resources.researchPoints;
  const ap = snapshot.turn.actionPointsRemaining;
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="pt-panel pt-notch pt-panel-grid p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#4F46E5] text-white">
            <FlaskConical className="h-4 w-4" />
          </span>
          <h3 className="font-mono-num text-xs font-black tracking-wide text-[#0F2942] uppercase sm:text-sm">
            TECH TREE &amp; RESEARCH ({research.unlockedTechIds.length}/{research.catalog.length})
          </h3>
        </div>
        <span className="font-mono-num border-2 border-[#0F2942] bg-[#4F46E5] px-2.5 py-0.5 text-xs font-black text-white shadow-[2px_2px_0_#0F2942]">
          {rp} RP พร้อมใช้
        </span>
      </div>

      {research.activeResearch && (
        <div className="mt-3 border-2 border-[#0F2942] bg-[#EEF2FF] p-3 shadow-[2px_2px_0_#4F46E5]">
          <div className="flex items-center justify-between text-xs font-black text-[#3730A3]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#4F46E5]" />
              กำลังวิจัย: {research.activeResearch.techId}
            </span>
            <span className="font-mono-num">
              {research.activeResearch.progress}% (เหลือ {research.activeResearch.turnsRemaining}{' '}
              เทิร์น)
            </span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden border-2 border-[#0F2942] bg-white">
            <div
              className="h-full bg-[#4F46E5] transition-all"
              style={{ width: `${research.activeResearch.progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {research.catalog.map((tech) => {
          const isUnlocked = unlockedSet.has(tech.techId);
          const isActive = research.activeResearch?.techId === tech.techId;
          const prereqsMet = tech.prerequisites.every((p) => unlockedSet.has(p));
          const canResearch =
            !isFinished && !isUnlocked && !isActive && prereqsMet && rp >= tech.cost && ap >= 1;

          return (
            <div
              key={tech.techId}
              className={`flex flex-col justify-between border-2 p-3 shadow-[2px_2px_0_#0F2942] ${
                isUnlocked
                  ? 'border-[#0F2942] bg-[#ECFDF5]'
                  : isActive
                    ? 'pt-selected-cyan bg-[#EEF2FF]'
                    : 'border-[#0F2942] bg-white'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`border px-2 py-0.5 font-mono-num text-[10px] font-black uppercase ${
                      BRANCH_COLORS[tech.branch]
                    }`}
                  >
                    {tech.branch} · T{tech.tier}
                  </span>
                  <span className="font-mono-num text-xs font-black text-[#4F46E5]">
                    {tech.cost} RP
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-black text-[#0F2942]">{tech.name}</div>
                <div className="font-mono-num mt-0.5 text-[11px] font-semibold text-[#475569]">
                  ผลลัพธ์: {tech.effects.join(', ')}
                </div>
                {tech.prerequisites.length > 0 && (
                  <div className="font-mono-num mt-0.5 text-[10px] text-[#64748B]">
                    เงื่อนไขก่อนหน้า: {tech.prerequisites.join(', ')}
                  </div>
                )}
              </div>

              <div className="mt-3">
                {isUnlocked ? (
                  <span className="inline-flex items-center gap-1 border border-[#10B981] bg-white px-2 py-0.5 text-xs font-black text-[#047857]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ปลดล็อกแล้ว
                  </span>
                ) : !prereqsMet ? (
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#64748B]">
                    <Lock className="h-3.5 w-3.5" />
                    ต้องวิจัยขั้นก่อนหน้าก่อน
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canResearch || pendingAction}
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      void startResearch(tech.techId);
                    }}
                    className="pt-btn-sm w-full bg-[#4F46E5] px-3 py-1.5 text-xs font-black text-white disabled:opacity-45"
                  >
                    {isActive ? 'กำลังวิจัยอยู่...' : `เริ่มวิจัย (${tech.cost} RP · 1 AP)`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
