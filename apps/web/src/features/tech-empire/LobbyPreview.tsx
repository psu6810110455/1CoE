import type { TechEmpireV1 } from '@1coe/shared';
import { Check, Copy, Crown, LogOut, QrCode, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { LiveCampusBackdrop } from './LiveCampusBackdrop';
import { playPixelSfx } from './pixelAudio';
import { PixelIcon } from './PixelSprites';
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
    <div className="px-ui-root relative flex min-h-[calc(100vh-44px)] flex-col items-center justify-center px-3 py-4">
      <LiveCampusBackdrop />

      <div className="relative z-10 w-full max-w-[700px]">
        {/* Dark Pixel Lobby Header */}
        <div className="px-panel-dark flex flex-wrap items-center justify-between gap-4 !border-[8px] !p-4 shadow-[4px_4px_0_#142233]">
          <div className="min-w-0 flex-1">
            <span className="px-font-pixel inline-block bg-[#142233] px-2 py-0.5 text-[10px] text-[#67E8F9]">
              {sessionMode === 'live' ? 'LIVE LOBBY' : 'SANDBOX LOBBY'}
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-white">
              ห้องรอเริ่มเกม ·{' '}
              <span className="px-font-pixel text-[#FBBF24]">{lobby.room.roomCode}</span>
            </h2>
            <p className="px-font-num mt-0.5 text-xs text-[#9EB0C4]">
              {lobby.room.mode} · สูงสุด {lobby.room.maxPlayers} คน · {lobby.room.maxTurns} วัน (
              {lobby.room.turnDurationSec}s/วัน)
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleCopy('code')}
                className="px-btn-slate !border-[5px] !px-2.5 !py-1 text-xs"
              >
                {copied === 'code' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#67E8F9]" />
                )}
                <span>{copied === 'code' ? 'คัดลอกรหัสแล้ว' : `รหัส: ${lobby.room.roomCode}`}</span>
              </button>
              <button
                type="button"
                onClick={() => handleCopy('link')}
                className="px-btn-slate !border-[5px] !px-2.5 !py-1 text-xs"
              >
                {copied === 'link' ? (
                  <Check className="h-3.5 w-3.5 text-[#4ADE80]" />
                ) : (
                  <QrCode className="h-3.5 w-3.5 text-[#67E8F9]" />
                )}
                <span>{copied === 'link' ? 'คัดลอกลิงก์แล้ว' : 'ลิงก์ชวนเพื่อน'}</span>
              </button>
              {onOpenProjector && (
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    onOpenProjector();
                  }}
                  className="px-btn-gold !border-[5px] !px-2.5 !py-1 text-xs"
                >
                  <PixelIcon name="ico_projector" size={14} />
                  <span>จอโปรเจกเตอร์</span>
                </button>
              )}
            </div>
          </div>

          <div className="px-slot flex items-center gap-2.5 !border-[6px] !p-2">
            <QrCodeSvg value={joinUrl} size={76} className="rounded-none" />
            <div className="text-left">
              <div className="px-font-pixel text-[9px] text-[#475569]">ROOM CODE</div>
              <div className="px-font-pixel text-lg font-bold tracking-wider text-[#142233]">
                {lobby.room.roomCode}
              </div>
              <div className="text-[10px] font-semibold text-[#475569]">สแกนเข้าห้องทันที</div>
            </div>
          </div>
        </div>

        {/* Light Pixel Roster & Action Panel */}
        <div className="px-panel-light mt-2 !border-[10px] !p-4 shadow-[4px_4px_0_#142233]">
          <div className="flex items-center justify-between text-xs font-bold text-[#142233]">
            <span className="inline-flex items-center gap-1.5">
              <PixelIcon name="ico_worker" size={15} />
              ผู้เล่นในห้อง ({lobby.players.length}/{lobby.room.maxPlayers})
            </span>
            <span className="px-font-num text-[11px] text-[#475569]">
              พร้อมแล้ว {lobby.players.filter((p) => p.isReady).length}/{lobby.players.length}
            </span>
          </div>

          <div className="mt-2.5 space-y-1.5">
            {lobby.players.map((player) => {
              const isSelf = player.playerId === lobby.self.playerId;
              return (
                <div
                  key={player.playerId}
                  className={`flex flex-wrap items-center justify-between gap-2 !border-[5px] !px-2.5 !py-1.5 ${
                    isSelf ? 'px-slot-selected' : 'px-slot'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <div className="px-font-pixel flex h-8 w-8 items-center justify-center bg-[#142233] text-xs font-bold text-[#FBBF24]">
                      {player.displayName.slice(0, 1).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 text-sm font-bold text-[#142233]">
                        <span>{player.displayName}</span>
                        {player.isHost && (
                          <span className="inline-flex items-center gap-0.5 bg-[#FEF3C7] px-1.5 py-0.5 text-[9px] font-bold text-[#92400E]">
                            <Crown className="h-2.5 w-2.5" />
                            HOST
                          </span>
                        )}
                        {isSelf && (
                          <span className="px-font-pixel bg-[#142233] px-1.5 py-0.5 text-[9px] text-[#67E8F9]">
                            YOU
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-semibold text-[#475569]">
                        {player.companyName}
                        {player.specialization ? ` · สาย ${player.specialization}` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-bold ${
                        player.connectionStatus === 'online'
                          ? 'bg-[#14532D] text-[#4ADE80]'
                          : 'bg-[#78350F] text-[#FDE68A]'
                      }`}
                    >
                      {player.connectionStatus === 'online' ? (
                        <Wifi className="h-3 w-3" />
                      ) : (
                        <WifiOff className="h-3 w-3" />
                      )}
                      {player.connectionStatus === 'online' ? 'ONLINE' : 'SYNC'}
                    </span>

                    <span className="inline-flex items-center gap-1 bg-[#142233] px-2 py-0.5 text-[10px] font-bold text-white">
                      <PixelIcon
                        name={player.isReady ? 'ico_check' : 'ico_clock'}
                        size={12}
                      />
                      <span className={player.isReady ? 'text-[#4ADE80]' : 'text-[#CBD5E1]'}>
                        {player.isReady ? 'พร้อม' : 'รอ'}
                      </span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#D4DDE7] pt-3">
            {sessionMode === 'live' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    void refreshLiveState();
                  }}
                  className="px-btn-light !border-[5px] !px-2.5 !py-1 text-xs"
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
                  className="px-btn-danger !border-[5px] !px-2.5 !py-1 text-xs"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>ออกจากห้อง</span>
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-[#475569]">
                พร้อมแล้วกดเริ่มเกมเพื่อเข้าสู่แผนที่เมือง 2D
              </span>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pendingAction}
                onClick={() => {
                  playPixelSfx('click', sfxEnabled);
                  void toggleReady();
                }}
                className="px-btn-light !border-[6px] !px-3.5 !py-1 text-xs"
              >
                {selfPlayer?.isReady ? 'ยกเลิกพร้อม' : 'พร้อมเริ่มเกม'}
              </button>
              <button
                type="button"
                disabled={!canStart}
                onClick={() => {
                  playPixelSfx('build', sfxEnabled);
                  void startGame();
                }}
                className="px-btn-gold !border-[6px] !px-4 !py-1 text-xs shadow-[2px_2px_0_#142233]"
              >
                <PixelIcon name="ico_play" size={14} />
                <span>{sessionMode === 'live' ? 'เริ่มเกมเลย' : 'เข้าสู่เมือง 2D'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
