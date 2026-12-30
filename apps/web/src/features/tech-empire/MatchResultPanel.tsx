import type { TechEmpireV1 } from '@1coe/shared';
import { Award, TrendingUp, Trophy } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

interface MatchResultPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

export function MatchResultPanel({ snapshot }: MatchResultPanelProps) {
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="space-y-4 rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-5 w-5 text-[#D97706]" />
          <div>
            <h3 className="text-sm font-bold text-[#0F2942] sm:text-base">
              {isFinished ? 'สรุปผลการแข่งขัน (Match Finished)' : 'ตารางคะแนน 5 มิติ & กราฟแนวโน้ม'}
            </h3>
            <p className="text-[11px] text-[#64748B]">
              ห้อง {snapshot.room.roomCode} · Turn {snapshot.turn.turnNumber}/
              {snapshot.turn.maxTurns}
            </p>
          </div>
        </div>
        {isFinished && (
          <span className="rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-extrabold text-[#166534]">
            FINAL RESULTS
          </span>
        )}
      </div>

      {/* Leaderboard with 5-pillar breakdown */}
      <div className="space-y-2">
        {snapshot.leaderboard.map((row) => {
          const isSelf = row.playerId === snapshot.self.playerId;
          return (
            <div
              key={row.playerId}
              className={`rounded-xl border p-3 ${
                isSelf ? 'border-[#93C5FD] bg-[#EFF6FF]/70' : 'border-[#E2E8F0] bg-[#F8FAFC]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-num flex h-7 w-7 items-center justify-center rounded-lg bg-[#1D4ED8] text-xs font-extrabold text-white">
                    #{row.rank}
                  </span>
                  <div>
                    <div className="text-sm font-bold text-[#0F2942]">
                      {row.companyName}{' '}
                      <span className="text-xs font-normal text-[#64748B]">
                        ({row.displayName})
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] text-[#64748B]">
                      Cash {row.cash.toLocaleString()}G · Valuation {row.valuation.toLocaleString()}
                      G · Tech {row.techCount}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-right">
                  <div className="text-base font-extrabold text-[#1D4ED8]">
                    {row.totalScore} pts
                  </div>
                  <div className="text-[10px] text-[#64748B]">
                    Δ Rank {row.rankDelta >= 0 ? `+${row.rankDelta}` : row.rankDelta}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 grid grid-cols-5 gap-1.5 text-center text-[10px]">
                {(
                  [
                    ['Tech', row.breakdown.technology],
                    ['Econ', row.breakdown.economy],
                    ['Ind', row.breakdown.industry],
                    ['Innov', row.breakdown.innovation],
                    ['Resil', row.breakdown.resilience],
                  ] as const
                ).map(([label, val]) => (
                  <div key={label} className="rounded-lg bg-white px-1.5 py-1 shadow-2xs">
                    <div className="text-[#64748B]">{label}</div>
                    <div className="font-mono-num font-bold text-[#0F2942]">{val}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {/* Awards */}
      {snapshot.awards.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2942]">
            <Award className="h-4 w-4 text-[#D97706]" />
            <span>รางวัลพิเศษ (Awards)</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {snapshot.awards.map((aw) => (
              <div
                key={aw.awardId}
                className="flex items-center justify-between rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs"
              >
                <span className="font-bold text-[#92400E]">{aw.title}</span>
                <span className="font-mono-num font-bold text-[#B45309]">
                  {aw.winnerPlayerId} ({aw.metricValue})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* History Trend Chart */}
      {snapshot.history.length > 0 && (
        <div>
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#0F2942]">
            <TrendingUp className="h-4 w-4 text-[#1D4ED8]" />
            <span>กราฟคะแนนและมูลค่าบริษัทตามเทิร์น</span>
          </div>
          <div className="h-48 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={snapshot.history}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="turnNumber" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="totalScore"
                  name="Score"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="researchPoints"
                  name="RP"
                  stroke="#7C3AED"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}
