import type { TechEmpireV1 } from '@1coe/shared';
import { Award, TrendingUp, Trophy } from 'lucide-react';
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

interface MatchResultPanelProps {
  snapshot: TechEmpireV1.Snapshot;
}

export function MatchResultPanel({ snapshot }: MatchResultPanelProps) {
  const isFinished = snapshot.room.status === 'finished';

  return (
    <div className="pt-panel pt-notch pt-panel-grid space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[#0F2942] pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#F59E0B] text-[#0F2942]">
            <Trophy className="h-4 w-4" />
          </span>
          <div>
            <h3 className="font-mono-num text-xs font-black tracking-wide text-[#0F2942] uppercase sm:text-sm">
              {isFinished ? 'MATCH FINISHED · FINAL STANDINGS' : '5-PILLAR SCOREBOARD & TRENDS'}
            </h3>
            <p className="font-mono-num text-[11px] font-bold text-[#475569]">
              ROOM {snapshot.room.roomCode} · DAY {snapshot.turn.turnNumber}/
              {snapshot.turn.maxTurns}
            </p>
          </div>
        </div>
        {isFinished && (
          <span className="font-mono-num border-2 border-[#0F2942] bg-[#10B981] px-3 py-1 text-xs font-black text-white shadow-[2px_2px_0_#0F2942]">
            FINAL RESULTS
          </span>
        )}
      </div>

      {/* Leaderboard with 5-pillar breakdown */}
      <div className="space-y-2.5">
        {snapshot.leaderboard.map((row) => {
          const isSelf = row.playerId === snapshot.self.playerId;
          return (
            <div
              key={row.playerId}
              className={`border-2 p-3 shadow-[2px_2px_0_#0F2942] ${
                isSelf ? 'border-[#06B6D4] bg-[#ECFEFF]' : 'border-[#0F2942] bg-white'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="font-mono-num flex h-7 w-7 items-center justify-center border-2 border-[#0F2942] bg-[#0F2942] text-xs font-black text-[#F59E0B]">
                    #{row.rank}
                  </span>
                  <div>
                    <div className="text-sm font-black text-[#0F2942]">
                      {row.companyName}{' '}
                      <span className="text-xs font-semibold text-[#475569]">
                        ({row.displayName})
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] font-semibold text-[#475569]">
                      Cash {row.cash.toLocaleString()}G · Valuation {row.valuation.toLocaleString()}
                      G · Tech {row.techCount}
                    </div>
                  </div>
                </div>
                <div className="font-mono-num text-right">
                  <div className="text-base font-black text-[#4F46E5]">{row.totalScore} pts</div>
                  <div className="text-[10px] font-bold text-[#475569]">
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
                  <div key={label} className="border border-[#0F2942] bg-white px-1.5 py-1">
                    <div className="font-bold text-[#475569]">{label}</div>
                    <div className="font-mono-num font-black text-[#0F2942]">{val}</div>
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
          <div className="flex items-center gap-1.5 font-mono-num text-xs font-black text-[#0F2942]">
            <Award className="h-4 w-4 text-[#F59E0B]" />
            <span>SPECIAL AWARDS</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {snapshot.awards.map((aw) => (
              <div
                key={aw.awardId}
                className="flex items-center justify-between border-2 border-[#0F2942] bg-[#FFFBEB] px-3 py-2 text-xs shadow-[2px_2px_0_#0F2942]"
              >
                <span className="font-black text-[#92400E]">{aw.title}</span>
                <span className="font-mono-num font-black text-[#B45309]">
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
          <div className="mb-2 flex items-center gap-1.5 font-mono-num text-xs font-black text-[#0F2942]">
            <TrendingUp className="h-4 w-4 text-[#06B6D4]" />
            <span>SCORE &amp; RESEARCH HISTORY</span>
          </div>
          <div className="h-48 w-full border-2 border-[#0F2942] bg-white p-2 shadow-[2px_2px_0_#0F2942]">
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
                  stroke="#4F46E5"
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
  );
}
