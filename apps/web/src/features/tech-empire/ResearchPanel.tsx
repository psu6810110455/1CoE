import type { TechEmpireV1 } from '@1coe/shared';
import { CheckCircle2, FlaskConical, Lock, Sparkles } from 'lucide-react';
import { useTechEmpireStore } from './store';

interface ResearchPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

const BRANCH_COLORS: Record<TechEmpireV1.Research['catalog'][number]['branch'], string> = {
  hardware: 'bg-[#EFF6FF] text-[#1D4ED8] border-[#BFDBFE]',
  software: 'bg-[#F5F3FF] text-[#7C3AED] border-[#DDD6FE]',
  cloud: 'bg-[#F0F9FF] text-[#0284C7] border-[#BAE6FD]',
  resources: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
};

export function ResearchPanel({ snapshot }: ResearchPanelProps) {
  const startResearch = useTechEmpireStore((s) => s.startResearch);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);

  const { research, company } = snapshot.city;
  const unlockedSet = new Set(research.unlockedTechIds);
  const rp = company.resources.researchPoints;
  const ap = snapshot.turn.actionPointsRemaining;
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-[#7C3AED]" />
          <h3 className="text-sm font-bold text-[#0F2942]">
            Technology Tree &amp; Research ({research.unlockedTechIds.length}/{research.catalog.length})
          </h3>
        </div>
        <span className="font-mono-num rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-bold text-[#7C3AED]">
          {rp} RP พร้อมใช้
        </span>
      </div>

      {research.activeResearch && (
        <div className="mt-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-3">
          <div className="flex items-center justify-between text-xs font-bold text-[#5B21B6]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" />
              กำลังวิจัย: {research.activeResearch.techId}
            </span>
            <span className="font-mono-num">
              {research.activeResearch.progress}% (เหลือ {research.activeResearch.turnsRemaining}{' '}
              เทิร์น)
            </span>
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white">
            <div
              className="h-full rounded-full bg-[#7C3AED] transition-all"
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
              className={`flex flex-col justify-between rounded-xl border p-3 ${
                isUnlocked
                  ? 'border-[#86EFAC] bg-[#F0FDF4]'
                  : isActive
                    ? 'border-[#C4B5FD] bg-[#F5F3FF]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                      BRANCH_COLORS[tech.branch]
                    }`}
                  >
                    {tech.branch} · T{tech.tier}
                  </span>
                  <span className="font-mono-num text-xs font-bold text-[#7C3AED]">
                    {tech.cost} RP
                  </span>
                </div>
                <div className="mt-1.5 text-sm font-bold text-[#0F2942]">{tech.name}</div>
                <div className="font-mono-num mt-0.5 text-[11px] text-[#64748B]">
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
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#166534]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    ปลดล็อกแล้ว
                  </span>
                ) : !prereqsMet ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B]">
                    <Lock className="h-3.5 w-3.5" />
                    ต้องวิจัยขั้นก่อนหน้าก่อน
                  </span>
                ) : (
                  <button
                    type="button"
                    disabled={!canResearch || pendingAction}
                    onClick={() => void startResearch(tech.techId)}
                    className="w-full rounded-lg bg-[#7C3AED] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#6D28D9] disabled:opacity-45"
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
