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
    <div className="fixed inset-0 z-50 flex flex-col overflow-auto bg-gradient-to-br from-[#0B1120] via-[#0F2942] to-[#1E3A8A] p-6 text-white">
      {/* Top Broadcast Header */}
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#38BDF8] to-[#1D4ED8] shadow-lg">
            <Monitor className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="text-xs font-extrabold uppercase tracking-widest text-[#38BDF8]">
              1CoE: TECH EMPIRE · CLASSROOM PROJECTOR VIEW
            </div>
            <h2 className="text-2xl font-black tracking-tight text-white">
              {isSnapshot
                ? `Live Match — Turn ${state.turn.turnNumber}/${state.turn.maxTurns} (${state.turn.phase})`
                : `Lobby — รอผู้เล่นเข้าร่วม (${state.players.length}/${state.room.maxPlayers})`}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-sm font-bold text-white backdrop-blur transition hover:bg-white/20"
        >
          <X className="h-4 w-4" />
          <span>ปิดจอโปรเจกเตอร์ (ESC)</span>
        </button>
      </div>

      {/* Main Projector Body */}
      <div className="mx-auto mt-6 grid w-full max-w-6xl flex-1 gap-6 lg:grid-cols-12">
        {/* Left: Giant QR + Room Code */}
        <div className="flex flex-col items-center justify-center rounded-3xl border border-white/15 bg-white/10 p-6 text-center backdrop-blur lg:col-span-5">
          <span className="rounded-full bg-[#38BDF8]/20 px-3 py-1 text-xs font-extrabold uppercase tracking-widest text-[#67E8F9]">
            สแกน QR หรือกรอกรหัสเข้าห้อง
          </span>

          <div className="mt-4 rounded-2xl bg-white p-3 shadow-2xl">
            <QrCodeSvg value={joinUrl} size={220} />
          </div>

          <div className="mt-5 text-xs font-bold uppercase tracking-widest text-[#93C5FD]">
            ROOM CODE
          </div>
          <div className="font-mono-num mt-1 text-5xl font-black tracking-[0.22em] text-[#FACC15] drop-shadow">
            {state.room.roomCode}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/15 px-4 py-2 text-xs font-bold text-white transition hover:bg-white/25"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#4ADE80]" />
                <span>คัดลอกลิงก์เข้าห้องแล้ว!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>คัดลอกลิงก์ ?join={state.room.roomCode}</span>
              </>
            )}
          </button>

          <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
            <div className="rounded-2xl bg-black/25 p-3">
              <div className="text-[11px] font-semibold text-[#93C5FD]">ผู้เล่นในห้อง</div>
              <div className="font-mono-num mt-0.5 text-2xl font-black text-white">
                {state.players.length}/{state.room.maxPlayers}
              </div>
            </div>
            <div className="rounded-2xl bg-black/25 p-3">
              <div className="text-[11px] font-semibold text-[#93C5FD]">พร้อมแล้ว</div>
              <div className="font-mono-num mt-0.5 text-2xl font-black text-[#4ADE80]">
                {readyCount}/{state.players.length}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Leaderboard OR Lobby Roster */}
        <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur lg:col-span-7">
          {isSnapshot ? (
            <>
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-lg font-black text-[#FACC15]">
                  <Trophy className="h-5 w-5" />
                  <span>LIVE CLASSROOM LEADERBOARD</span>
                </h3>
                <span className="font-mono-num rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-[#67E8F9]">
                  {state.room.maxTurns} Turns · {state.room.turnDurationSec}s/turn
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {state.leaderboard.slice(0, 12).map((row) => {
                  const medal =
                    row.rank === 1
                      ? 'bg-[#FACC15] text-[#451A03]'
                      : row.rank === 2
                        ? 'bg-[#E2E8F0] text-[#0F2942]'
                        : row.rank === 3
                          ? 'bg-[#F97316] text-white'
                          : 'bg-white/15 text-white';
                  return (
                    <div
                      key={row.playerId}
                      className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/25 px-4 py-3"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono-num flex h-9 w-9 items-center justify-center rounded-xl text-sm font-black ${medal}`}
                        >
                          #{row.rank}
                        </span>
                        <div>
                          <div className="text-base font-extrabold text-white">
                            {row.companyName}
                          </div>
                          <div className="text-xs text-[#93C5FD]">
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
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-2 text-lg font-black text-[#67E8F9]">
                  <Users className="h-5 w-5" />
                  <span>รายชื่อผู้ก่อตั้งในห้อง ({state.players.length})</span>
                </h3>
                <span className="font-mono-num rounded-full bg-[#4ADE80]/20 px-3 py-1 text-xs font-bold text-[#4ADE80]">
                  Ready {readyCount}/{state.players.length}
                </span>
              </div>

              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {state.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between rounded-2xl border border-white/10 bg-black/25 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-sm font-extrabold text-white">
                        <span>{p.displayName}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />}
                      </div>
                      <div className="truncate text-xs text-[#93C5FD]">{p.companyName}</div>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-extrabold ${
                        p.isReady
                          ? 'bg-[#22C55E] text-[#052E16]'
                          : 'bg-white/15 text-white/80'
                      }`}
                    >
                      {p.isReady ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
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
