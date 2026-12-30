import type { TechEmpireV1 } from '@1coe/shared';
import { Check, CheckCircle2, Clock, Copy, Crown, Monitor, Trophy, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { QrCodeSvg } from './QrCodeSvg';

interface HostProjectorModalProps {
  state: TechEmpireV1.State;
  onClose: () => void;
}

function getJoinUrl(roomCode: string): string {
  if (typeof window === 'undefined') return `?join=${roomCode}`;
  const url = new URL(window.location.href);
  url.search = `?join=${roomCode}`;
  return url.toString();
}

export function HostProjectorModal({ state, onClose }: HostProjectorModalProps) {
  const [copied, setCopied] = useState(false);
  const joinUrl = getJoinUrl(state.room.roomCode);
  const isSnapshot = 'city' in state;
  const readyCount = state.players.filter((p) => p.isReady).length;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  function handleCopy() {
    void navigator.clipboard?.writeText(joinUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-auto bg-[#0B1730] p-6 text-white">
      {/* Top Broadcast Header */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-b-2 border-[#06B6D4]/50 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center border-2 border-[#06B6D4] bg-[#1E293B]">
            <Monitor className="h-5 w-5 text-[#67E8F9]" />
          </div>
          <div>
            <div className="font-mono-num text-[11px] font-extrabold tracking-widest text-[#67E8F9] uppercase">
              1CoE: TECH EMPIRE · CLASSROOM PROJECTOR VIEW
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white">
              {isSnapshot
                ? `Live Match — Day ${state.turn.turnNumber}/${state.turn.maxTurns} (${state.turn.phase})`
                : `Lobby — รอผู้เล่นเข้าร่วม (${state.players.length}/${state.room.maxPlayers})`}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 border border-white/25 bg-[#1E293B] px-3.5 py-2 text-xs font-black text-white transition hover:border-[#06B6D4]"
        >
          <X className="h-4 w-4" />
          <span>ปิดจอโปรเจกเตอร์ (ESC)</span>
        </button>
      </div>

      {/* Main Projector Body */}
      <div className="mx-auto mt-6 grid w-full max-w-6xl flex-1 gap-6 lg:grid-cols-12">
        {/* Left: Giant QR + Room Code */}
        <div className="flex flex-col items-center justify-center border-2 border-white/20 bg-[#0F2942] p-6 text-center lg:col-span-5">
          <span className="border border-[#06B6D4]/60 bg-[#06B6D4]/15 px-3 py-1 font-mono-num text-[11px] font-extrabold tracking-widest text-[#67E8F9] uppercase">
            สแกน QR หรือกรอกรหัสเข้าห้อง
          </span>

          <div className="mt-4 border-2 border-[#06B6D4] bg-white p-3">
            <QrCodeSvg value={joinUrl} size={220} />
          </div>

          <div className="mt-5 font-mono-num text-xs font-bold tracking-widest text-[#94A3B8] uppercase">
            ROOM CODE
          </div>
          <div className="font-mono-num mt-1 text-5xl font-black tracking-[0.22em] text-[#F59E0B]">
            {state.room.roomCode}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="mt-4 inline-flex items-center gap-2 border border-white/25 bg-[#1E293B] px-4 py-2 text-xs font-bold text-white transition hover:border-[#06B6D4]"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#10B981]" />
                <span>คัดลอกลิงก์เข้าห้องแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 text-[#67E8F9]" />
                <span>คัดลอกลิงก์ ?join={state.room.roomCode}</span>
              </>
            )}
          </button>

          <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
            <div className="border border-white/15 bg-[#0B1730] p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">ผู้เล่นในห้อง</div>
              <div className="font-mono-num mt-0.5 text-2xl font-black text-white">
                {state.players.length}/{state.room.maxPlayers}
              </div>
            </div>
            <div className="border border-white/15 bg-[#0B1730] p-3">
              <div className="text-[11px] font-semibold text-[#94A3B8]">พร้อมแล้ว</div>
              <div className="font-mono-num mt-0.5 text-2xl font-black text-[#10B981]">
                {readyCount}/{state.players.length}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Leaderboard OR Lobby Roster */}
        <div className="border-2 border-white/20 bg-[#0F2942] p-6 lg:col-span-7">
          {isSnapshot ? (
            <>
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <h3 className="flex items-center gap-2 font-mono-num text-base font-black text-[#F59E0B]">
                  <Trophy className="h-5 w-5" />
                  <span>LIVE CLASSROOM LEADERBOARD</span>
                </h3>
                <span className="font-mono-num border border-white/20 bg-[#1E293B] px-3 py-1 text-xs font-bold text-[#67E8F9]">
                  {state.room.maxTurns} Days · {state.room.turnDurationSec}s/day
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {state.leaderboard.slice(0, 12).map((row) => {
                  const medal =
                    row.rank === 1
                      ? 'bg-[#F59E0B] text-[#0F2942]'
                      : row.rank === 2
                        ? 'bg-[#E2E8F0] text-[#0F2942]'
                        : row.rank === 3
                          ? 'bg-[#EA580C] text-white'
                          : 'bg-[#1E293B] text-white';
                  return (
                    <div
                      key={row.playerId}
                      className="flex items-center justify-between border border-white/15 bg-[#0B1730] px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono-num flex h-8 w-8 items-center justify-center text-sm font-black ${medal}`}
                        >
                          #{row.rank}
                        </span>
                        <div>
                          <div className="text-base font-black text-white">{row.companyName}</div>
                          <div className="text-xs text-[#94A3B8]">
                            {row.displayName} · Tech {row.techCount} · Valuation{' '}
                            {row.valuation.toLocaleString()}G
                          </div>
                        </div>
                      </div>
                      <div className="font-mono-num text-right">
                        <div className="text-2xl font-black text-[#67E8F9]">
                          {row.totalScore} <span className="text-xs font-bold">pts</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <h3 className="flex items-center gap-2 font-mono-num text-base font-black text-[#67E8F9]">
                  <Users className="h-5 w-5" />
                  <span>รายชื่อผู้ก่อตั้งในห้อง ({state.players.length})</span>
                </h3>
                <span className="font-mono-num border border-[#10B981]/50 bg-[#052E16] px-3 py-1 text-xs font-bold text-[#6EE7B7]">
                  Ready {readyCount}/{state.players.length}
                </span>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {state.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between border border-white/15 bg-[#0B1730] px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-sm font-black text-white">
                        <span>{p.displayName}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[#F59E0B]" />}
                      </div>
                      <div className="truncate text-xs text-[#94A3B8]">{p.companyName}</div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 px-2.5 py-0.5 font-mono-num text-[10px] font-black ${
                        p.isReady ? 'bg-[#10B981] text-white' : 'bg-[#1E293B] text-[#94A3B8]'
                      }`}
                    >
                      {p.isReady ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {p.isReady ? 'READY' : 'WAIT'}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
