import type { TechEmpireV1 } from '@1coe/shared';
import { useEffect, useRef, useState } from 'react';
import { useCampusLivingStore } from './campusLivingStore';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
import { useTechEmpireStore } from './store';

interface DailyReportCardProps {
  snapshot: TechEmpireV1.Snapshot;
}

interface ReportData {
  dayNumber: number;
  netIncome: number;
  rpGain: number;
  activeWorkers: number;
  totalWorkers: number;
  damagedCount: number;
  disasterTitle: string | null;
}

export function DailyReportCard({ snapshot }: DailyReportCardProps) {
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
  const dayPhase = useCampusLivingStore((s) => s.dayPhase);

  const prevTurnRef = useRef<number>(snapshot.turn.turnNumber);
  const [report, setReport] = useState<ReportData | null>(null);
  const [pendingReport, setPendingReport] = useState<ReportData | null>(null);

  // Capture daily summary whenever turnNumber advances
  useEffect(() => {
    const currentTurn = snapshot.turn.turnNumber;
    if (currentTurn > prevTurnRef.current) {
      const activeBuildings = snapshot.city.buildings.filter((b) => b.status === 'active');
      const rpGain = activeBuildings.reduce(
        (acc, b) => acc + (b.outputPerTurn.researchPoints ?? 0),
        0,
      );
      const { workforceTotal, workforceIdle } = snapshot.city.company.resources;
      const damagedCount = snapshot.city.buildings.filter((b) => b.status === 'damaged').length;
      const data: ReportData = {
        dayNumber: currentTurn,
        netIncome: snapshot.city.company.netIncomeLastTurn,
        rpGain,
        activeWorkers: Math.max(0, workforceTotal - workforceIdle),
        totalWorkers: workforceTotal,
        damagedCount,
        disasterTitle: snapshot.activeEvents[0]?.title ?? null,
      };
      setPendingReport(data);
    }
    prevTurnRef.current = currentTurn;
  }, [snapshot]);

  // Display card once dawn_arrive or day starts after night transition
  useEffect(() => {
    if (!pendingReport) return undefined;
    if (dayPhase === 'dawn_arrive' || dayPhase === 'day') {
      setReport(pendingReport);
      setPendingReport(null);
    }
    return undefined;
  }, [dayPhase, pendingReport]);

  // Auto-dismiss after 6.5s so it never gets in the way
  useEffect(() => {
    if (!report) return undefined;
    const timer = window.setTimeout(() => setReport(null), 6500);
    return () => window.clearTimeout(timer);
  }, [report]);

  if (!report) return null;

  return (
    <div className="px-ui-root pointer-events-auto absolute top-14 left-3 z-45 w-64 max-w-[calc(100vw-1.5rem)]">
      <div className="px-panel-light !border-[8px] !p-0 shadow-[3px_3px_0_#142233]">
        <div className="flex items-center justify-between bg-[#1E324A] px-2.5 py-1.5 text-white">
          <span className="flex items-center gap-1.5 text-xs font-bold">
            <PixelIcon name="ico_sun" size={14} />
            <span>เข้าสู่วันที่ {report.dayNumber}</span>
          </span>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setReport(null);
            }}
            aria-label="ปิดสรุปประจำวัน"
          >
            <PixelIcon name="ico_close" size={14} />
          </button>
        </div>

        <div className="space-y-1.5 p-2.5 text-xs">
          <div className="grid grid-cols-2 gap-1.5">
            <div className="px-slot !border-[4px] !p-1.5">
              <div className="flex items-center gap-1 text-[10px] text-[#475569]">
                <PixelIcon name="ico_gold" size={12} />
                <span>กำไรสุทธิ</span>
              </div>
              <div
                className={`px-font-num mt-0.5 text-xs font-bold ${
                  report.netIncome >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                }`}
              >
                {report.netIncome >= 0 ? `+${report.netIncome}G` : `${report.netIncome}G`}
              </div>
            </div>

            <div className="px-slot !border-[4px] !p-1.5">
              <div className="flex items-center gap-1 text-[10px] text-[#475569]">
                <PixelIcon name="ico_research" size={12} />
                <span>แต้มวิจัย</span>
              </div>
              <div className="px-font-num mt-0.5 text-xs font-bold text-[#2563EB]">
                +{report.rpGain} RP
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-semibold text-[#334155]">
            <span className="inline-flex items-center gap-1">
              <PixelIcon name="ico_worker" size={13} />
              <span>พนักงานทำงาน</span>
            </span>
            <span className="px-font-num font-bold text-[#142233]">
              {report.activeWorkers}/{report.totalWorkers} คน
            </span>
          </div>

          {report.damagedCount > 0 && (
            <div className="flex items-center gap-1.5 bg-[#FEF2F2] px-2 py-1 text-[11px] font-bold text-[#991B1B]">
              <PixelIcon name="ico_warning" size={13} />
              <span>มีอาคารเสียหาย {report.damagedCount} หลัง</span>
            </div>
          )}

          {report.disasterTitle && (
            <div className="flex items-center gap-1.5 bg-[#FFFBEB] px-2 py-1 text-[11px] font-bold text-[#92400E]">
              <PixelIcon name="ico_shield" size={13} />
              <span className="truncate">{report.disasterTitle}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
