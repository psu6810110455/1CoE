import type { TechEmpireV1 } from '@1coe/shared';
import { Lock } from 'lucide-react';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
import { useTechEmpireStore } from './store';

interface ResearchPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

const BRANCH_META: Record<
  TechEmpireV1.Research['catalog'][number]['branch'],
  { label: string; badgeCls: string; accent: string }
> = {
  hardware: { label: 'ฮาร์ดแวร์', badgeCls: 'bg-[#1E3A8A] text-[#60A5FA]', accent: '#2563EB' },
  software: { label: 'ซอฟต์แวร์', badgeCls: 'bg-[#312E81] text-[#A5B4FC]', accent: '#4F46E5' },
  cloud: { label: 'คลาวด์ & AI', badgeCls: 'bg-[#0E7490] text-[#67E8F9]', accent: '#06B6D4' },
  resources: { label: 'พลังงาน & แร่', badgeCls: 'bg-[#78350F] text-[#FDE68A]', accent: '#F59E0B' },
};

const EFFECT_LABELS: Record<string, string> = {
  unlock_factory: 'ปลดล็อกโรงงานผลิตชิ้นส่วน',
  boost_factory: 'เพิ่มผลผลิตโรงงานชิ้นส่วน +50%',
  boost_office: 'เพิ่มรายได้สำนักงาน +25%',
  reduce_upkeep: 'ลดค่าบำรุงรักษาอาคารทั้งเมือง -20%',
  boost_data_center: 'เพิ่ม Data & Compute ดาต้าเซ็นเตอร์ +35%',
  boost_research_lab: 'เพิ่มแต้มวิจัยแล็บ +40%',
  boost_power_plant: 'เพิ่มกำลังไฟฟ้าโรงไฟฟ้า +5 หน่วย',
  disaster_resilience: 'เพิ่มความพร้อมรับมือภัยพิบัติ +15%',
};

function formatEffect(effect: string): string {
  return EFFECT_LABELS[effect] ?? effect.replace(/_/g, ' ');
}

export function ResearchPanel({ snapshot }: ResearchPanelProps) {
  const startResearch = useTechEmpireStore((s) => s.startResearch);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

  const { research, company } = snapshot.city;
  const unlockedSet = new Set(research.unlockedTechIds);
  const techNameById = new Map(research.catalog.map((t) => [t.techId, t.name]));
  const rp = company.resources.researchPoints;
  const ap = snapshot.turn.actionPointsRemaining;
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="px-ui-root space-y-3">
      {/* Dark Pixel Header */}
      <div className="px-panel-dark flex flex-wrap items-center justify-between gap-2 !border-[8px] !px-3.5 !py-2 shadow-[3px_3px_0_#142233]">
        <div className="flex items-center gap-2">
          <PixelIcon name="ico_tech" size={18} />
          <h3 className="text-sm font-bold text-white">
            สายเทคโนโลยีและงานวิจัย{' '}
            <span className="px-font-num text-[#67E8F9]">
              ({research.unlockedTechIds.length}/{research.catalog.length})
            </span>
          </h3>
        </div>
        <div className="px-hud-slot flex items-center gap-1.5 px-2.5 py-1">
          <PixelIcon name="ico_research" size={15} />
          <span className="px-font-num text-xs font-bold text-[#67E8F9]">{rp} RP พร้อมใช้</span>
        </div>
      </div>

      {/* Main Light Pixel Panel */}
      <div className="px-panel-light space-y-3 !border-[10px] !p-4 shadow-[4px_4px_0_#142233]">
        {research.activeResearch && (
          <div className="px-slot-selected !border-[6px] !p-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#142233]">
              <span className="inline-flex items-center gap-1.5">
                <PixelIcon name="ico_research" size={15} />
                กำลังวิจัย:{' '}
                {techNameById.get(research.activeResearch.techId) ??
                  research.activeResearch.techId}
              </span>
              <span className="px-font-num text-[#2563EB]">
                {research.activeResearch.progress}% (เหลือ {research.activeResearch.turnsRemaining}{' '}
                วัน)
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden border-2 border-[#142233] bg-[#142233]">
              <div
                className="h-full bg-[#38BDF8] transition-all"
                style={{ width: `${research.activeResearch.progress}%` }}
              />
            </div>
          </div>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {research.catalog.map((tech) => {
            const isUnlocked = unlockedSet.has(tech.techId);
            const isActive = research.activeResearch?.techId === tech.techId;
            const prereqsMet = tech.prerequisites.every((p) => unlockedSet.has(p));
            const canResearch =
              !isFinished && !isUnlocked && !isActive && prereqsMet && rp >= tech.cost && ap >= 1;
            const branchCfg = BRANCH_META[tech.branch];

            return (
              <div
                key={tech.techId}
                className={`relative flex flex-col justify-between !border-[6px] !p-2.5 ${
                  isActive ? 'px-slot-selected' : 'px-slot'
                }`}
              >
                {/* Top Branch Accent Stripe */}
                <span
                  className="absolute top-0 right-1 left-1 h-1"
                  style={{ backgroundColor: branchCfg.accent }}
                />

                <div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <span className={`px-1.5 py-0.5 text-[10px] font-bold ${branchCfg.badgeCls}`}>
                      {branchCfg.label} · ขั้น {tech.tier}
                    </span>
                    <span className="px-font-num bg-[#142233] px-1.5 py-0.5 text-[11px] font-bold text-[#67E8F9]">
                      {tech.cost} RP
                    </span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-[#142233]">{tech.name}</div>
                  <div className="mt-0.5 text-[11px] font-semibold text-[#334155]">
                    ผลลัพธ์: {tech.effects.map(formatEffect).join(', ')}
                  </div>
                  {tech.prerequisites.length > 0 && (
                    <div className="mt-0.5 text-[10px] font-semibold text-[#475569]">
                      ต้องวิจัยก่อน:{' '}
                      {tech.prerequisites.map((p) => techNameById.get(p) ?? p).join(', ')}
                    </div>
                  )}
                </div>

                <div className="mt-2.5">
                  {isUnlocked ? (
                    <span className="inline-flex items-center gap-1.5 bg-[#14532D] px-2 py-0.5 text-xs font-bold text-[#4ADE80]">
                      <PixelIcon name="ico_check" size={14} />
                      <span>ปลดล็อกแล้ว</span>
                    </span>
                  ) : !prereqsMet ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#64748B]">
                      <Lock className="h-3.5 w-3.5" />
                      <span>ต้องวิจัยขั้นก่อนหน้าก่อน</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={!canResearch || pendingAction}
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        void startResearch(tech.techId);
                      }}
                      className="px-btn-blue w-full !border-[5px] !py-1 text-xs"
                    >
                      <PixelIcon name="ico_research" size={13} />
                      <span>
                        {isActive ? 'กำลังวิจัยอยู่...' : `เริ่มวิจัย (${tech.cost} RP · 1 AP)`}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
