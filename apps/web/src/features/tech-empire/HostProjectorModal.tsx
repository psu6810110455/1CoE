import type { TechEmpireV1 } from '@1coe/shared';
import { Check, Copy, Crown } from 'lucide-react';
import { useEffect, useState } from 'react';
import { PixelIcon } from './PixelSprites';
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
    <div className="px-ui-root px-world-backdrop fixed inset-0 z-50 flex flex-col overflow-auto p-5 text-white">
      {/* Top Broadcast Header */}
      <div className="px-panel-dark mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 !border-[8px] !px-4 !py-3 shadow-[4px_4px_0_#142233]">
        <div className="flex items-center gap-3">
          <div className="px-hud-slot flex h-10 w-10 items-center justify-center">
            <PixelIcon name="ico_projector" size={22} />
          </div>
          <div>
            <div className="px-font-pixel text-[10px] tracking-widest text-[#67E8F9]">
              1CoE: TECH EMPIRE · CLASSROOM PROJECTOR
            </div>
            <h2 className="text-xl font-bold text-white sm:text-2xl">
              {isSnapshot
                ? `การแข่งขันสด — วันที่ ${state.turn.turnNumber}/${state.turn.maxTurns}`
                : `ห้องรอเริ่มเกม — ผู้เล่น ${state.players.length}/${state.room.maxPlayers} คน`}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="px-btn-slate !border-[5px] !px-3 !py-1.5 text-xs"
        >
          <PixelIcon name="ico_close" size={14} />
          <span>ปิดจอโปรเจกเตอร์ (ESC)</span>
        </button>
      </div>

      {/* Main Projector Body */}
      <div className="mx-auto mt-5 grid w-full max-w-6xl flex-1 gap-5 lg:grid-cols-12">
        {/* Left: Giant QR + Room Code */}
        <div className="px-panel-dark flex flex-col items-center justify-center !border-[10px] !p-5 text-center shadow-[4px_4px_0_#142233] lg:col-span-5">
          <span className="px-font-pixel bg-[#142233] px-3 py-1 text-[10px] text-[#67E8F9]">
            สแกน QR หรือกรอกรหัสเข้าห้อง
          </span>

          <div className="px-slot mt-4 !border-[8px] !p-2.5">
            <QrCodeSvg value={joinUrl} size={210} />
          </div>

          <div className="px-font-pixel mt-4 text-[10px] tracking-widest text-[#9EB0C4]">
            ROOM CODE
          </div>
          <div className="px-font-pixel mt-1 text-4xl font-bold tracking-[0.2em] text-[#FBBF24] sm:text-5xl">
            {state.room.roomCode}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="px-btn-blue mt-4 !border-[5px] !px-4 !py-1.5 text-xs"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-[#4ADE80]" />
                <span>คัดลอกลิงก์เข้าห้องแล้ว</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4" />
                <span>คัดลอกลิงก์ ?join={state.room.roomCode}</span>
              </>
            )}
          </button>

          <div className="mt-5 grid w-full grid-cols-2 gap-3 text-left">
            <div className="px-hud-slot p-3">
              <div className="text-[11px] font-semibold text-[#9EB0C4]">ผู้เล่นในห้อง</div>
              <div className="px-font-num mt-0.5 text-2xl font-bold text-white">
                {state.players.length}/{state.room.maxPlayers}
              </div>
            </div>
            <div className="px-hud-slot p-3">
              <div className="text-[11px] font-semibold text-[#9EB0C4]">พร้อมแล้ว</div>
              <div className="px-font-num mt-0.5 text-2xl font-bold text-[#4ADE80]">
                {readyCount}/{state.players.length}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Leaderboard OR Lobby Roster */}
        <div className="px-panel-dark !border-[10px] !p-5 shadow-[4px_4px_0_#142233] lg:col-span-7">
          {isSnapshot ? (
            <>
              <div className="flex items-center justify-between border-b border-white/15 pb-3">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#FBBF24]">
                  <PixelIcon name="ico_trophy" size={18} />
                  <span>กระดานคะแนนสด (Live Leaderboard)</span>
                </h3>
                <span className="px-hud-slot px-font-num px-2.5 py-1 text-xs font-bold text-[#67E8F9]">
                  {state.room.maxTurns} วัน · {state.room.turnDurationSec}s/วัน
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {state.leaderboard.slice(0, 12).map((row) => {
                  const medal =
                    row.rank === 1
                      ? 'bg-[#FBBF24] text-[#142233]'
                      : row.rank === 2
                        ? 'bg-[#EBF0F5] text-[#142233]'
                        : row.rank === 3
                          ? 'bg-[#F97316] text-white'
                          : 'bg-[#2B4666] text-white';
                  return (
                    <div
                      key={row.playerId}
                      className="px-hud-slot flex items-center justify-between px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`px-font-pixel flex h-8 w-8 items-center justify-center text-sm font-bold ${medal}`}
                        >
                          #{row.rank}
                        </span>
                        <div>
                          <div className="text-base font-bold text-white">{row.companyName}</div>
                          <div className="text-xs text-[#9EB0C4]">
                            {row.displayName} · Tech {row.techCount} · มูลค่า{' '}
                            {row.valuation.toLocaleString()}G
                          </div>
                        </div>
                      </div>
                      <div className="px-font-num text-right">
                        <div className="text-2xl font-bold text-[#67E8F9]">
                          {row.totalScore} <span className="text-xs">pts</span>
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
                <h3 className="flex items-center gap-2 text-base font-bold text-[#67E8F9]">
                  <PixelIcon name="ico_worker" size={18} />
                  <span>รายชื่อผู้ก่อตั้งในห้อง ({state.players.length})</span>
                </h3>
                <span className="px-font-num bg-[#14532D] px-2.5 py-1 text-xs font-bold text-[#4ADE80]">
                  พร้อมแล้ว {readyCount}/{state.players.length}
                </span>
              </div>

              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                {state.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="px-hud-slot flex items-center justify-between px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 truncate text-sm font-bold text-white">
                        <span>{p.displayName}</span>
                        {p.isHost && <Crown className="h-3.5 w-3.5 shrink-0 text-[#FBBF24]" />}
                      </div>
                      <div className="truncate text-xs text-[#9EB0C4]">{p.companyName}</div>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-1 bg-[#142233] px-2 py-0.5 text-[10px] font-bold">
                      <PixelIcon name={p.isReady ? 'ico_check' : 'ico_clock'} size={12} />
                      <span className={p.isReady ? 'text-[#4ADE80]' : 'text-[#9EB0C4]'}>
                        {p.isReady ? 'พร้อม' : 'รอ'}
                      </span>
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
