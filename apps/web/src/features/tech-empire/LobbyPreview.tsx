import type { TechEmpireV1 } from '@1coe/shared';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  LogOut,
  Monitor,
  Play,
  QrCode,
  RefreshCw,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useState } from 'react';
import { QrCodeSvg } from './QrCodeSvg';
import { useTechEmpireStore } from './store';

interface LobbyPreviewProps {
  lobby: TechEmpireV1.Lobby;
  onOpenProjector?: () => void;
}

function buildJoinUrl(roomCode: string): string {
  if (typeof window === 'undefined') return `?join=${roomCode}`;
  const url = new URL(window.location.href);
  url.search = `?join=${roomCode}`;
  return url.toString();
}

export function LobbyPreview({ lobby, onOpenProjector }: LobbyPreviewProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const toggleReady = useTechEmpireStore((s) => s.toggleReady);
  const startGame = useTechEmpireStore((s) => s.startGame);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);

  const selfPlayer = lobby.players.find((p) => p.playerId === lobby.self.playerId);
  const allReady = lobby.players.every((p) => p.isReady);
  const minPlayersMet =
    lobby.room.mode === 'singleplayer' ? lobby.players.length >= 1 : lobby.players.length >= 2;
  const canStart = Boolean(selfPlayer?.isHost && allReady && minPlayersMet && !pendingAction);
  const joinUrl = buildJoinUrl(lobby.room.roomCode);

  function handleCopy(kind: 'code' | 'link') {
    void navigator.clipboard?.writeText(kind === 'code' ? lobby.room.roomCode : joinUrl);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="overflow-hidden rounded-3xl border-2 border-[#93C5FD] bg-white shadow-[0_8px_0_rgba(15,41,66,0.12)]">
        {/* Vibrant Lobby Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[#0F172A] via-[#1E3A8A] to-[#0284C7] p-6 text-white">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#38BDF8]/20 px-3 py-0.5 text-[11px] font-extrabold text-[#7DD3FC]">
              {sessionMode === 'live'
                ? 'LIVE ROOM · CLASSROOM BATTLE'
                : 'FIXTURE SANDBOX · lobby.json'}
            </span>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-white">
              ห้องรอเริ่มเกม ({lobby.room.mode})
            </h2>
            <p className="mt-0.5 text-xs text-[#BAE6FD]">
              ห้อง {lobby.room.roomId} · สูงสุด {lobby.room.maxPlayers} คน · {lobby.room.maxTurns}{' '}
              เทิร์น ({lobby.room.turnDurationSec}s/เทิร์น)
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('code')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/20"
              >
                {copied === 'code' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>รหัส: {lobby.room.roomCode}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#67E8F9] transition hover:bg-white/20"
              >
                {copied === 'link' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <QrCode className="h-3.5 w-3.5" />
                )}
                <span>{copied === 'link' ? 'คัดลอกลิงก์แล้ว!' : 'คัดลอกลิงก์ชวนเพื่อน'}</span>
              </button>
              {onOpenProjector && (
                <button
                  type="button"
                  onClick={onOpenProjector}
                  className="game-btn-gold inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#451A03]"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>จอโปรเจกเตอร์ (QR ใหญ่)</span>
                </button>
              )}
            </div>
          </div>

          {/* Scannable QR + Giant Room Code */}
          <div className="flex items-center gap-3 rounded-2xl border border-white/20 bg-white/10 p-3 backdrop-blur">
            <QrCodeSvg value={joinUrl} size={96} />
            <div className="text-left">
              <div className="text-[10px] font-bold uppercase tracking-widest text-[#BAE6FD]">
                SCAN OR ENTER
              </div>
              <div className="font-mono-num text-2xl font-black tracking-widest text-[#FACC15]">
                {lobby.room.roomCode}
              </div>
              <div className="mt-1 text-[10px] text-[#E0F2FE]">สแกนมือถือเข้าห้องทันที</div>
            </div>
          </div>
        </div>

        {/* Player Roster */}
        <div className="p-6">
          <div className="flex items-center justify-between text-xs font-bold text-[#0F2942]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#1D4ED8]" />
              ผู้เล่นในห้อง ({lobby.players.length}/{lobby.room.maxPlayers})
            </span>
            <span className="font-mono-num text-[11px] text-[#64748B]">
              seq #{lobby.lastSequence}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {lobby.players.map((player) => {
              const isSelf = player.playerId === lobby.self.playerId;
              return (
                <div
                  key={player.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 p-3 transition ${
                    isSelf
                      ? 'border-[#60A5FA] bg-gradient-to-r from-[#EFF6FF] to-[#F0F9FF]'
                      : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#1D4ED8] to-[#0284C7] font-black text-white shadow-xs">
                      {player.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#0F2942]">
                        <span>{player.displayName}</span>
                        {player.isHost && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#B45309]">
                            <Crown className="h-3 w-3" />
                            Host
                          </span>
                        )}
                        {isSelf && (
                          <span className="rounded-full bg-[#1D4ED8] px-2 py-0.5 text-[10px] font-extrabold text-white">
                            You
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-medium text-[#64748B]">
                        {player.companyName}
                        {player.specialization ? ` · สาย ${player.specialization}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                        player.connectionStatus === 'online'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {player.connectionStatus === 'online' ? (
                        <Wifi className="h-3 w-3" />
                      ) : (
                        <WifiOff className="h-3 w-3" />
                      )}
                      {player.connectionStatus}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                        player.isReady
                          ? 'bg-[#16A34A] text-white shadow-xs'
                          : 'bg-[#E2E8F0] text-[#475569]'
                      }`}
                    >
                      {player.isReady ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <Clock className="h-3.5 w-3.5" />
                      )}
                      {player.isReady ? 'READY' : 'WAITING'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t border-[#E2E8F0] pt-4">
            {sessionMode === 'live' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void refreshLiveState()}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-xs font-bold text-[#475569] hover:border-[#60A5FA] hover:text-[#1D4ED8]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>ซิงก์ห้อง</span>
                </button>
                <button
                  type="button"
                  onClick={leaveLiveRoom}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-bold text-[#991B1B] hover:bg-[#FEE2E2]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>ออกจากห้อง</span>
                </button>
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={pendingAction}
                onClick={() => void toggleReady()}
                className="rounded-xl border-2 border-[#93C5FD] bg-[#EFF6FF] px-4 py-2 text-xs font-extrabold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-45"
              >
                {selfPlayer?.isReady ? 'ยกเลิก Ready (SET_READY)' : 'พร้อมเริ่มเกม (SET_READY)'}
              </button>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => void startGame()}
                className="game-btn-primary inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] px-5 py-2 text-xs font-black text-white disabled:opacity-45"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {sessionMode === 'live'
                    ? 'เริ่มเกมเลย! (START_GAME)'
                    : 'เริ่มเกม (START_GAME → M2 Fixture)'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
