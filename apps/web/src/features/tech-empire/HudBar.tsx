import type { TechEmpireV1 } from '@1coe/shared';
import {
  Activity,
  Box,
  Clock,
  Coins,
  Cpu,
  Database,
  FastForward,
  FlaskConical,
  Mountain,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { useTechEmpireStore } from './store';

interface HudBarProps {
  snapshot: TechEmpireV1.Snapshot;
}

const STAGE_LABEL: Record<TechEmpireV1.Company['stage'], string> = {
  startup: 'Startup',
  small_business: 'Small Business',
  tech_corporation: 'Tech Corp',
  global_enterprise: 'Global Enterprise',
  superpower: 'Tech Superpower',
};

function getRemainingSeconds(turn: TechEmpireV1.Snapshot['turn']): number | null {
  if (!turn.endsAt) return null;
  const diffMs = new Date(turn.endsAt).getTime() - new Date(turn.serverTime).getTime();
  return Math.max(0, Math.round(diffMs / 1000));
}

export function HudBar({ snapshot }: HudBarProps) {
  const endTurn = useTechEmpireStore((s) => s.endTurn);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const { company } = snapshot.city;
  const { resources } = company;
  const { turn, room } = snapshot;
  const remainingSec = getRemainingSeconds(turn);
  const isFinished = room.status === 'finished';

  const metrics = [
    {
      label: 'Money',
      value: `${resources.money.toLocaleString()}G`,
      sub: `${company.netIncomeLastTurn >= 0 ? '+' : ''}${company.netIncomeLastTurn}/turn`,
      icon: Coins,
      color: 'text-[#B45309] bg-[#FFFBEB] border-[#FDE68A]',
    },
    {
      label: 'Materials',
      value: String(resources.rawMaterials),
      sub: 'Raw',
      icon: Mountain,
      color: 'text-[#92400E] bg-[#FEF3C7] border-[#FCD34D]',
    },
    {
      label: 'Energy',
      value: `${resources.energyUsed}/${resources.energyCapacity}`,
      sub: 'Used/Cap',
      icon: Zap,
      color: 'text-[#D97706] bg-[#FFFBEB] border-[#FDE68A]',
    },
    {
      label: 'Workforce',
      value: `${resources.workforceIdle}/${resources.workforceTotal}`,
      sub: 'Idle/Total',
      icon: Users,
      color: 'text-[#1D4ED8] bg-[#EFF6FF] border-[#BFDBFE]',
    },
    {
      label: 'Research',
      value: `${resources.researchPoints} RP`,
      sub: `${snapshot.city.research.unlockedTechIds.length} unlocked`,
      icon: FlaskConical,
      color: 'text-[#7C3AED] bg-[#F5F3FF] border-[#DDD6FE]',
    },
    {
      label: 'Components',
      value: String(resources.components),
      sub: 'Stock',
      icon: Box,
      color: 'text-[#0F766E] bg-[#F0FDFA] border-[#99F6E4]',
    },
    {
      label: 'Data / Compute',
      value: `${resources.data} · ${resources.computeUsed}/${resources.computeCapacity}`,
      sub: 'Data · Comp',
      icon: Database,
      color: 'text-[#0284C7] bg-[#F0F9FF] border-[#BAE6FD]',
    },
  ];

  return (
    <div className="space-y-2.5 rounded-2xl border border-[#DBEAFE] bg-white p-3.5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
            <Cpu className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-[#0F2942] sm:text-base">{company.name}</h2>
              <span className="rounded-full bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
                {STAGE_LABEL[company.stage]}
              </span>
            </div>
            <p className="font-mono-num text-[11px] text-[#64748B]">
              Room {room.roomCode} · {room.mode} · seq #{snapshot.lastSequence}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono-num inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-xs font-bold text-[#1D4ED8]">
            <Activity className="h-3.5 w-3.5" />
            Turn {turn.turnNumber}/{turn.maxTurns} ({turn.phase})
          </span>
          <span className="font-mono-num inline-flex items-center gap-1 rounded-lg border border-[#99F6E4] bg-[#F0FDFA] px-2.5 py-1 text-xs font-bold text-[#0F766E]">
            <Sparkles className="h-3.5 w-3.5" />
            AP {turn.actionPointsRemaining}/{turn.actionPointsMax}
          </span>
          {remainingSec !== null && (
            <span className="font-mono-num inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-semibold text-[#334155]">
              <Clock className="h-3.5 w-3.5 text-[#64748B]" />
              {remainingSec}s
            </span>
          )}
          <button
            type="button"
            disabled={isFinished || pendingAction}
            onClick={() => void endTurn()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#1E40AF] disabled:opacity-45"
          >
            <FastForward className="h-3.5 w-3.5" />
            <span>{isFinished ? 'จบเกมแล้ว' : 'จบเทิร์น (END_TURN)'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        {metrics.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`rounded-xl border px-2.5 py-1.5 ${item.color}`}
            >
              <div className="flex items-center justify-between text-[10px] font-semibold opacity-80">
                <span>{item.label}</span>
                <Icon className="h-3 w-3" />
              </div>
              <div className="font-mono-num mt-0.5 truncate text-xs font-bold text-[#0F2942]">
                {item.value}
              </div>
              <div className="font-mono-num truncate text-[10px] text-[#64748B]">{item.sub}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
