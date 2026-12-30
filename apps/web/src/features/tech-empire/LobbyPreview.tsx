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
import { playPixelSfx } from './pixelAudio';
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
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);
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
    playPixelSfx('click', sfxEnabled);
    void navigator.clipboard?.writeText(kind === 'code' ? lobby.room.roomCode : joinUrl);
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <div className="pt-panel pt-notch relative bg-white">
        {/* Clean CoE Lobby Header */}
        <div className="flex flex-wrap items-center justify-between gap-5 border-b-2 border-[#0F2942] bg-[#0F2942] px-6 py-5 text-white">
          <div className="min-w-0 flex-1">
            <span className="inline-block border border-[#06B6D4]/60 bg-[#06B6D4]/15 px-2 py-0.5 font-mono-num text-[10px] font-bold text-[#67E8F9]">
              {sessionMode === 'live' ? 'LIVE CLASSROOM LOBBY' : 'SANDBOX LOBBY'}
            </span>
            <h2 className="mt-2 text-xl font-black tracking-tight text-white">
              ห้องรอเริ่มเกม · {lobby.room.roomCode}
            </h2>
            <p className="font-mono-num mt-1 text-xs text-[#94A3B8]">
              {lobby.room.mode} · สูงสุด {lobby.room.maxPlayers} คน · {lobby.room.maxTurns} วัน (
              {lobby.room.turnDurationSec}s/วัน)
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('code')}
                className="inline-flex items-center gap-1.5 border border-white/25 bg-[#1E293B] px-3 py-1.5 font-mono-num text-xs font-bold text-white hover:border-[#06B6D4]"
              >
                {copied === 'code' ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#67E8F9]" />
                )}
                <span>{copied === 'code' ? 'คัดลอกรหัสแล้ว' : `รหัส: ${lobby.room.roomCode}`}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="inline-flex items-center gap-1.5 border border-white/25 bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#E2E8F0] hover:border-[#06B6D4]"
              >
                {copied === 'link' ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <QrCode className="h-3.5 w-3.5 text-[#67E8F9]" />
                )}
                <span>{copied === 'link' ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกลิงก์ชวนเพื่อน'}</span>
              </button>
              {onOpenProjector && (
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    onOpenProjector();
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#F59E0B] bg-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#0F2942]"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>จอโปรเจกเตอร์</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 border border-white/20 bg-[#1E293B] p-3">
            <QrCodeSvg value={joinUrl} size={84} className="rounded-none" />
            <div className="text-left">
              <div className="font-mono-num text-[9px] font-bold tracking-widest text-[#94A3B8]">
                ROOM CODE
              </div>
              <div className="font-mono-num text-xl font-black tracking-widest text-[#F59E0B]">
                {lobby.room.roomCode}
              </div>
              <div className="mt-0.5 text-[10px] text-[#CBD5E1]">สแกนเข้าห้องทันที</div>
            </div>
          </div>
        </div>

        {/* Clean Tier-2 Player Roster */}
        <div className="p-6">
          <div className="flex items-center justify-between text-xs font-black text-[#0F2942]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#1D4ED8]" />
              ผู้เล่นในห้อง ({lobby.players.length}/{lobby.room.maxPlayers})
            </span>
            <span className="font-mono-num text-[11px] font-semibold text-[#64748B]">
              SEQ #{lobby.lastSequence}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {lobby.players.map((player) => {
              const isSelf = player.playerId === lobby.self.playerId;
              return (
                <div
                  key={player.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 border px-3.5 py-2.5 ${
                    isSelf ? 'border-[#06B6D4] bg-[#ECFEFF]/60' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center bg-[#0F2942] font-mono-num text-xs font-black text-white">
                      {player.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-black text-[#0F2942]">
                        <span>{player.displayName}</span>
                        {player.isHost && (
                          <span className="inline-flex items-center gap-0.5 bg-[#FEF3C7] px-1.5 py-0.5 font-mono-num text-[9px] font-black text-[#92400E]">
                            <Crown className="h-2.5 w-2.5" />
                            HOST
                          </span>
                        )}
                        {isSelf && (
                          <span className="bg-[#0F2942] px-1.5 py-0.5 font-mono-num text-[9px] font-black text-[#67E8F9]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#475569]">
                        {player.companyName}
                        {player.specialization ? ` · สาย ${player.specialization}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono-num text-[10px] font-bold ${
                        player.connectionStatus === 'online'
                          ? 'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]'
                          : 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                      }`}
                    >
                      {player.connectionStatus === 'online' ? (
                        <Wifi className="h-3 w-3" />
                      ) : (
                        <WifiOff className="h-3 w-3" />
                      )}
                      {player.connectionStatus.toUpperCase()}
                    </span>

                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 font-mono-num text-[10px] font-black ${
                        player.isReady
                          ? 'bg-[#10B981] text-white'
                          : 'border border-[#CBD5E1] bg-white text-[#64748B]'
                      }`}
                    >
                      {player.isReady ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : (
                        <Clock className="h-3 w-3" />
                      )}
                      {player.isReady ? 'READY' : 'WAIT'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Primary vs Secondary Action Footer */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
            {sessionMode === 'live' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    void refreshLiveState();
                  }}
                  className="pt-btn-sm inline-flex items-center gap-1 bg-[#F8FAFC] px-3 py-1.5 text-xs font-bold text-[#0F2942]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>ซิงก์ห้อง</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    leaveLiveRoom();
                  }}
                  className="pt-btn-sm inline-flex items-center gap-1 border-[#FECACA] bg-[#FEF2F2] px-3 py-1.5 text-xs font-bold text-[#B91C1C]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>ออกจากห้อง</span>
                </button>
              </div>
            ) : (
              <span className="text-xs text-[#64748B]">
                พร้อมแล้วกดเริ่มเกมเพื่อเข้าสู่แผนที่เมือง 2D
              </span>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={pendingAction}
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  void toggleReady();
                }}
                className="pt-btn-sm bg-white px-4 py-2 text-xs font-black text-[#0F2942] disabled:opacity-45"
              >
                {selfPlayer?.isReady ? 'ยกเลิก Ready' : 'พร้อมเริ่มเกม'}
              </button>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  playPixelSfx('build', sfxEnabled);
                  void startGame();
                }}
                className="pt-btn inline-flex items-center gap-1.5 bg-[#1D4ED8] px-5 py-2 text-xs font-black text-white hover:bg-[#1E40AF] disabled:opacity-45"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{sessionMode === 'live' ? 'เริ่มเกมเลย' : 'เข้าสู่เมือง 2D'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
