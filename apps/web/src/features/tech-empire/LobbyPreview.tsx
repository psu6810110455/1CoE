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
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="pt-panel pt-notch bg-white">
        {/* Pixel-Tech Lobby Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-[#0F2942] bg-[#0F2942] p-5 text-white">
          <div>
            <span className="inline-flex items-center gap-1 border border-[#06B6D4] bg-[#06B6D4]/15 px-2.5 py-0.5 font-mono-num text-[10px] font-extrabold text-[#67E8F9]">
              {sessionMode === 'live'
                ? 'LIVE ROOM · CLASSROOM BATTLE'
                : 'FIXTURE SANDBOX · lobby.json'}
            </span>
            <h2 className="mt-2 text-xl font-black tracking-tight text-white sm:text-2xl">
              ห้องรอเริ่มเกม ({lobby.room.mode})
            </h2>
            <p className="font-mono-num mt-0.5 text-xs text-[#94A3B8]">
              ID {lobby.room.roomId} · MAX {lobby.room.maxPlayers} · {lobby.room.maxTurns} DAYS (
              {lobby.room.turnDurationSec}s/DAY)
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('code')}
                className="pt-btn-sm inline-flex items-center gap-1.5 bg-[#1E293B] px-3 py-1.5 font-mono-num text-xs font-bold text-white"
              >
                {copied === 'code' ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#06B6D4]" />
                )}
                <span>CODE: {lobby.room.roomCode}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="pt-btn-sm inline-flex items-center gap-1.5 bg-[#1E293B] px-3 py-1.5 text-xs font-bold text-[#67E8F9]"
              >
                {copied === 'link' ? (
                  <Check className="h-3.5 w-3.5 text-[#10B981]" />
                ) : (
                  <QrCode className="h-3.5 w-3.5" />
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
                  className="pt-btn-sm inline-flex items-center gap-1.5 bg-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#0F2942]"
                >
                  <Monitor className="h-3.5 w-3.5" />
                  <span>จอโปรเจกเตอร์ (QR ใหญ่)</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 border-2 border-[#06B6D4] bg-[#1E293B] p-3">
            <QrCodeSvg value={joinUrl} size={92} className="rounded-none" />
            <div className="text-left">
              <div className="font-mono-num text-[10px] font-bold tracking-widest text-[#67E8F9]">
                SCAN OR ENTER
              </div>
              <div className="font-mono-num text-2xl font-black tracking-widest text-[#F59E0B]">
                {lobby.room.roomCode}
              </div>
              <div className="mt-1 text-[10px] text-[#CBD5E1]">สแกนมือถือเข้าห้องทันที</div>
            </div>
          </div>
        </div>

        {/* Player Roster */}
        <div className="pt-panel-grid p-5">
          <div className="flex items-center justify-between text-xs font-black text-[#0F2942]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#4F46E5]" />
              ผู้เล่นในห้อง ({lobby.players.length}/{lobby.room.maxPlayers})
            </span>
            <span className="font-mono-num text-[11px] text-[#475569]">
              SEQ #{lobby.lastSequence}
            </span>
          </div>

          <div className="mt-3 space-y-2">
            {lobby.players.map((player) => {
              const isSelf = player.playerId === lobby.self.playerId;
              return (
                <div
                  key={player.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 border-2 p-3 ${
                    isSelf
                      ? 'border-[#06B6D4] bg-[#ECFEFF] shadow-[2px_2px_0_#0F2942]'
                      : 'border-[#0F2942] bg-white shadow-[2px_2px_0_#0F2942]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center border-2 border-[#0F2942] bg-[#4F46E5] font-mono-num font-black text-white">
                      {player.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-black text-[#0F2942]">
                        <span>{player.displayName}</span>
                        {player.isHost && (
                          <span className="inline-flex items-center gap-0.5 border border-[#0F2942] bg-[#F59E0B] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[#0F2942]">
                            <Crown className="h-3 w-3" />
                            HOST
                          </span>
                        )}
                        {isSelf && (
                          <span className="border border-[#0F2942] bg-[#0F2942] px-1.5 py-0.5 font-mono-num text-[10px] font-black text-[#67E8F9]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-[#475569]">
                        {player.companyName}
                        {player.specialization ? ` · สาย ${player.specialization}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 border border-[#0F2942] px-2 py-0.5 font-mono-num text-[10px] font-extrabold ${
                        player.connectionStatus === 'online'
                          ? 'bg-[#ECFDF5] text-[#047857]'
                          : 'bg-[#FFFBEB] text-[#B45309]'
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
                      className={`inline-flex items-center gap-1 border-2 border-[#0F2942] px-2.5 py-0.5 font-mono-num text-[10px] font-black ${
                        player.isReady
                          ? 'bg-[#10B981] text-white'
                          : 'bg-[#E2E8F0] text-[#475569]'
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

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2.5 border-t-2 border-[#0F2942] pt-4">
            {sessionMode === 'live' ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    void refreshLiveState();
                  }}
                  className="pt-btn-sm inline-flex items-center gap-1 bg-white px-3 py-1.5 text-xs font-extrabold text-[#0F2942]"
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
                  className="pt-btn-sm inline-flex items-center gap-1 bg-[#EF4444] px-3 py-1.5 text-xs font-extrabold text-white"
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
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  void toggleReady();
                }}
                className="pt-btn bg-[#ECFEFF] px-4 py-2 text-xs font-black text-[#0F2942] disabled:opacity-45"
              >
                {selfPlayer?.isReady ? 'ยกเลิก Ready (SET_READY)' : 'พร้อมเริ่มเกม (SET_READY)'}
              </button>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  playPixelSfx('build', sfxEnabled);
                  void startGame();
                }}
                className="pt-btn inline-flex items-center gap-1.5 bg-[#06B6D4] px-5 py-2 text-xs font-black text-white disabled:opacity-45"
              >
                <Play className="h-3.5 w-3.5" />
                <span>
                  {sessionMode === 'live'
                    ? 'เริ่มเกมเลย (START_GAME)'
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
