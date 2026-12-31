import type { TechEmpireV1 } from '@1coe/shared';
import { Award, TrendingUp } from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PixelIcon } from './PixelSprites';

interface MatchResultPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

export function MatchResultPanel({ snapshot }: MatchResultPanelProps) {
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="px-ui-root space-y-3">
      {/* Dark Pixel Header */}
      <div className="px-panel-dark flex flex-wrap items-center justify-between gap-2 !border-[8px] !px-3.5 !py-2 shadow-[3px_3px_0_#142233]">
        <div className="flex items-center gap-2">
          <PixelIcon name="ico_trophy" size={18} />
          <div>
            <h3 className="text-sm font-bold text-white">
              {isFinished ? 'สรุปผลการแข่งขัน (Match Finished)' : 'ตารางคะแนน 5 เสาหลัก & แนวโน้ม'}
            </h3>
            <p className="px-font-num text-[11px] text-[#9EB0C4]">
              ห้อง {snapshot.room.roomCode} · DAY {snapshot.turn.turnNumber}/
              {snapshot.turn.maxTurns}
            </p>
          </div>
        </div>
        {isFinished && (
          <span className="px-font-pixel bg-[#14532D] px-2.5 py-1 text-[11px] text-[#4ADE80]">
            FINAL RESULTS
          </span>
        )}
      </div>

      {/* Main Light Pixel Panel */}
      <div className="px-panel-light space-y-3.5 !border-[10px] !p-4 shadow-[4px_4px_0_#142233]">
        {/* Leaderboard with 5-pillar breakdown */}
        <div className="space-y-2.5">
          {snapshot.leaderboard.map((row) => {
            const isSelf = row.playerId === snapshot.self.playerId;
            return (
              <div
                key={row.playerId}
                className={`!border-[6px] !p-3 ${isSelf ? 'px-slot-selected' : 'px-slot'}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="px-font-pixel flex h-8 w-8 items-center justify-center bg-[#142233] text-xs font-bold text-[#FBBF24]">
                      #{row.rank}
                    </span>
                    <div>
                      <div className="text-sm font-bold text-[#142233]">
                        {row.companyName}{' '}
                        <span className="text-xs font-semibold text-[#475569]">
                          ({row.displayName})
                        </span>
                      </div>
                      <div className="px-font-num text-[11px] font-semibold text-[#475569]">
                        Cash {row.cash.toLocaleString()}G · Valuation{' '}
                        {row.valuation.toLocaleString()}G · Tech {row.techCount}
                      </div>
                    </div>
                  </div>
                  <div className="px-font-num text-right">
                    <div className="text-base font-bold text-[#2563EB]">{row.totalScore} pts</div>
                    <div className="text-[10px] font-bold text-[#475569]">
                      Δ อันดับ {row.rankDelta >= 0 ? `+${row.rankDelta}` : row.rankDelta}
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
                    <div
                      key={label}
                      className="border-2 border-[#9EB0C4] bg-white px-1.5 py-1"
                    >
                      <div className="font-bold text-[#475569]">{label}</div>
                      <div className="px-font-num font-bold text-[#142233]">{val}</div>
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
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#142233]">
              <Award className="h-4 w-4 text-[#F59E0B]" />
              <span>รางวัลพิเศษ (Special Awards)</span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {snapshot.awards.map((aw) => (
                <div
                  key={aw.awardId}
                  className="px-slot flex items-center justify-between !border-[5px] !px-3 !py-2 text-xs"
                >
                  <span className="font-bold text-[#92400E]">{aw.title}</span>
                  <span className="px-font-num bg-[#142233] px-1.5 py-0.5 text-[11px] font-bold text-[#FBBF24]">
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
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-[#142233]">
              <TrendingUp className="h-4 w-4 text-[#0284C7]" />
              <span>กราฟคะแนนและแต้มวิจัยรายวัน</span>
            </div>
            <div className="px-slot h-52 w-full !border-[6px] !p-2">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={snapshot.history}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#CBD5E1" />
                  <XAxis dataKey="turnNumber" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11, fontWeight: 700 }} />
                  <Line
                    type="monotone"
                    dataKey="totalScore"
                    name="คะแนนรวม (Score)"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="researchPoints"
                    name="แต้มวิจัย (RP)"
                    stroke="#06B6D4"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
