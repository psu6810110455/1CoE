import type { TechEmpireV1 } from '@1coe/shared';
import { DoorOpen, FlaskConical, Play, PlusCircle, RefreshCw, Users } from 'lucide-react';
import { useState } from 'react';
import { getStoredRoomSession } from './roomClient';
import { useTechEmpireStore } from './store';

const SPECIALIZATIONS: { value: '' | TechEmpireV1.Player['specialization']; label: string }[] = [
  { value: '', label: 'ไม่ระบุสาย (อิสระ)' },
  { value: 'hardware', label: 'Hardware & Chips' },
  { value: 'software', label: 'Software & SaaS' },
  { value: 'cloud', label: 'Cloud & Data' },
  { value: 'resources', label: 'Resources & Energy' },
];

export function RoomPortal() {
  const createLiveRoom = useTechEmpireStore((s) => s.createLiveRoom);
  const joinLiveRoom = useTechEmpireStore((s) => s.joinLiveRoom);
  const resumeStoredSession = useTechEmpireStore((s) => s.resumeStoredSession);
  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const liveLoading = useTechEmpireStore((s) => s.liveLoading);

  const stored = getStoredRoomSession();

  const [tab, setTab] = useState<'create' | 'join'>('create');
  const [displayName, setDisplayName] = useState('Founder 455');
  const [companyName, setCompanyName] = useState('CoE Nova Tech');
  const [specialization, setSpecialization] = useState<
    '' | NonNullable<TechEmpireV1.Player['specialization']>
  >('hardware');

  // Create room options
  const [mode, setMode] = useState<TechEmpireV1.Room['mode']>('classroom');
  const [maxPlayers, setMaxPlayers] = useState(40);
  const [maxTurns, setMaxTurns] = useState(12);
  const [turnDurationSec, setTurnDurationSec] = useState(25);

  // Join room options
  const [roomCode, setRoomCode] = useState('');

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const profile: TechEmpireV1.CreateRoom['profile'] = {
      displayName: displayName.trim(),
      companyName: companyName.trim(),
      ...(specialization ? { specialization } : {}),
    };
    await createLiveRoom({
      schemaVersion: 1,
      mode,
      maxPlayers: mode === 'singleplayer' ? 1 : Math.max(2, Math.min(40, maxPlayers)),
      maxTurns: Math.max(1, maxTurns),
      turnDurationSec: Math.max(5, turnDurationSec),
      profile,
    });
  }

  async function handleJoin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const profile: TechEmpireV1.JoinRoom['profile'] = {
      displayName: displayName.trim(),
      companyName: companyName.trim(),
      ...(specialization ? { specialization } : {}),
    };
    await joinLiveRoom(roomCode, {
      schemaVersion: 1,
      profile,
    });
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {stored && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#86EFAC] bg-[#F0FDF4] p-4 shadow-xs">
          <div>
            <div className="text-xs font-bold text-[#166534]">พบเซสชันห้องเดิมในแท็บนี้</div>
            <div className="font-mono-num text-xs text-[#15803D]">
              Room Code: {stored.roomCode} ({stored.roomId})
            </div>
          </div>
          <button
            type="button"
            disabled={liveLoading}
            onClick={() => void resumeStoredSession()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#15803D] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>กลับเข้าห้องเดิม (Resume)</span>
          </button>
        </div>
      )}

      <div className="rounded-2xl border border-[#DBEAFE] bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#1D4ED8]">
              A-002 · Live Multiplayer (REST + Socket.IO)
            </span>
            <h2 className="mt-1.5 text-xl font-bold text-[#0F2942]">
              เข้าสู่ห้องแข่งขัน 1CoE: Tech Empire
            </h2>
            <p className="text-xs text-[#64748B]">
              รองรับทั้ง Guest Join และบัญชี `/api/auth` เดิม — สร้างห้องใหม่หรือใส่รหัส 6 ตัวเพื่อแข่งกับเพื่อน
            </p>
          </div>

          <button
            type="button"
            onClick={() => setSessionMode('sandbox')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-3 py-2 text-xs font-bold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span>เปิด Fixture Sandbox</span>
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1">
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              tab === 'create'
                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                : 'text-[#64748B] hover:text-[#0F2942]'
            }`}
          >
            <PlusCircle className="h-4 w-4" />
            <span>สร้างห้องใหม่ (Host)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('join')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition ${
              tab === 'join'
                ? 'bg-[#1D4ED8] text-white shadow-2xs'
                : 'text-[#64748B] hover:text-[#0F2942]'
            }`}
          >
            <DoorOpen className="h-4 w-4" />
            <span>เข้าร่วมด้วย Room Code</span>
          </button>
        </div>

        <form onSubmit={tab === 'create' ? handleCreate : handleJoin} className="mt-5 space-y-4">
          {tab === 'join' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F2942]">
                รหัสห้อง (6 ตัวอักษร A-Z / 0-9)
              </label>
              <input
                type="text"
                required
                maxLength={6}
                minLength={6}
                placeholder="เช่น COE123"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                className="font-mono-num w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-center text-lg font-extrabold tracking-widest text-[#0F2942] uppercase focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F2942]">ชื่อผู้เล่น</label>
              <input
                type="text"
                required
                maxLength={40}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold text-[#0F2942]">ชื่อบริษัท</label>
              <input
                type="text"
                required
                maxLength={40}
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-[#0F2942]">สายธุรกิจเริ่มต้น</label>
            <select
              value={specialization}
              onChange={(e) =>
                setSpecialization(
                  e.target.value as '' | NonNullable<TechEmpireV1.Player['specialization']>,
                )
              }
              className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
            >
              {SPECIALIZATIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {tab === 'create' && (
            <div className="grid gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-bold text-[#475569]">โหมดห้อง</label>
                <select
                  value={mode}
                  onChange={(e) => {
                    const nextMode = e.target.value as TechEmpireV1.Room['mode'];
                    setMode(nextMode);
                    if (nextMode === 'singleplayer') setMaxPlayers(1);
                    else if (maxPlayers < 2) setMaxPlayers(40);
                  }}
                  className="w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F2942]"
                >
                  <option value="classroom">Classroom (2–40 คน)</option>
                  <option value="quick_match">Quick Match (2–40 คน)</option>
                  <option value="singleplayer">Singleplayer (1 คน)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#475569]">จำนวนเทิร์น</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxTurns}
                  onChange={(e) => setMaxTurns(Number(e.target.value) || 12)}
                  className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-bold text-[#475569]">วิ/เทิร์น</label>
                <input
                  type="number"
                  min={5}
                  max={300}
                  value={turnDurationSec}
                  onChange={(e) => setTurnDurationSec(Number(e.target.value) || 25)}
                  className="font-mono-num w-full rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F2942]"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={liveLoading || (tab === 'join' && roomCode.length !== 6)}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-bold text-white shadow-xs transition hover:bg-[#1E40AF] disabled:opacity-45"
          >
            {tab === 'create' ? <Users className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            <span>
              {liveLoading
                ? 'กำลังเชื่อมต่อเซิร์ฟเวอร์...'
                : tab === 'create'
                  ? 'สร้างห้องแข่งขัน (POST /api/rooms)'
                  : 'เข้าร่วมห้อง (POST /api/rooms/:code/join)'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}
