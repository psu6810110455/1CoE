import type { TechEmpireV1 } from '@1coe/shared';
import { Check, CheckCircle2, Clock, Copy, Crown, LogOut, Play, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import { useState } from 'react';
import { useTechEmpireStore } from './store';

interface LobbyPreviewProps {
  lobby: TechEmpireV1.Lobby;
}

export function LobbyPreview({ lobby }: LobbyPreviewProps) {
  const sessionMode = useTechEmpireStore((s) => s.sessionMode);
  const pendingAction = useTechEmpireStore((s) => s.pendingAction);
  const toggleReady = useTechEmpireStore((s) => s.toggleReady);
  const startGame = useTechEmpireStore((s) => s.startGame);
  const refreshLiveState = useTechEmpireStore((s) => s.refreshLiveState);
  const leaveLiveRoom = useTechEmpireStore((s) => s.leaveLiveRoom);
  const [copied, setCopied] = useState(false);

  const selfPlayer = lobby.players.find((p) => p.playerId === lobby.self.playerId);
  const allReady = lobby.players.every((p) => p.isReady);
  const minPlayersMet =
    lobby.room.mode === 'singleplayer' ? lobby.players.length >= 1 : lobby.players.length >= 2;
  const canStart = Boolean(selfPlayer?.isHost && allReady && minPlayersMet && !pendingAction);

  function handleCopyCode() {
    void navigator.clipboard?.writeText(lobby.room.roomCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div className="rounded-2xl border border-[#DBEAFE] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
              {sessionMode === 'live'
                ? 'Live Room · ห้องแข่งขันจริง'
                : 'Fixture · docs/contracts/fixtures/lobby.json'}
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-[#0F2942]">
              ห้องรอเริ่มเกม ({lobby.room.mode})
            </h2>
            <p className="text-xs text-[#64748B]">
              ห้อง {lobby.room.roomId} · สูงสุด {lobby.room.maxPlayers} คน · {lobby.room.maxTurns}{' '}
              เทิร์น ({lobby.room.turnDurationSec}s/เทิร์น)
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyCode}
            title="คัดลอกรหัสห้อง"
            className="rounded-xl border-2 border-dashed border-[#93C5FD] bg-[#EFF6FF] px-4 py-2 text-center transition hover:bg-[#DBEAFE]"
          >
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#1D4ED8]">
              <span>Room Code</span>
              {copied ? <Check className="h-3 w-3 text-[#16A34A]" /> : <Copy className="h-3 w-3" />}
            </div>
            <div className="font-mono-num text-2xl font-extrabold tracking-widest text-[#0F2942]">
              {lobby.room.roomCode}
            </div>
          </button>
        </div>

        <div className="mt-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#475569]">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[#1D4ED8]" />
              ผู้เล่นในห้อง ({lobby.players.length}/{lobby.room.maxPlayers})
            </span>
            <span className="font-mono-num text-[11px] text-[#64748B]">
              seq #{lobby.lastSequence}
            </span>
          </div>

          {lobby.players.map((player) => {
            const isSelf = player.playerId === lobby.self.playerId;
            return (
              <div
                key={player.playerId}
                className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                  isSelf ? 'border-[#93C5FD] bg-[#EFF6FF]/60' : 'border-[#E2E8F0] bg-[#F8FAFC]'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white font-bold text-[#1D4ED8] shadow-2xs">
                    {player.displayName.slice(0, 1).toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#0F2942]">
                      <span>{player.displayName}</span>
                      {player.isHost && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#FEF3C7] px-1.5 py-0.5 text-[10px] font-bold text-[#B45309]">
                          <Crown className="h-3 w-3" />
                          Host
                        </span>
                      )}
                      {isSelf && (
                        <span className="rounded bg-[#DBEAFE] px-1.5 py-0.5 text-[10px] font-bold text-[#1D4ED8]">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[#64748B]">
                      {player.companyName}
                      {player.specialization ? ` · สาย ${player.specialization}` : ''}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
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
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                      player.isReady
                        ? 'bg-[#16A34A] text-white'
                        : 'bg-[#E2E8F0] text-[#475569]'
                    }`}
                  >
                    {player.isReady ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {player.isReady ? 'Ready' : 'Waiting'}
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
                className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#475569] hover:border-[#BFDBFE] hover:text-[#1D4ED8]"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>ซิงก์ห้อง</span>
              </button>
              <button
                type="button"
                onClick={leaveLiveRoom}
                className="inline-flex items-center gap-1 rounded-lg border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-1.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEE2E2]"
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
              className="rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2 text-xs font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-45"
            >
              {selfPlayer?.isReady ? 'ยกเลิก Ready (SET_READY)' : 'พร้อมเริ่มเกม (SET_READY)'}
            </button>
            <button
              type="button"
              disabled={!canStart}
              onClick={() => void startGame()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#1E40AF] disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {sessionMode === 'live'
                  ? 'เริ่มเกม (START_GAME)'
                  : 'เริ่มเกม (START_GAME → M2 Fixture)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
