import type { TechEmpireV1 } from '@1coe/shared';
import {
  Cloud,
  Cpu,
  DoorOpen,
  FlaskConical,
  Mountain,
  Play,
  PlusCircle,
  RefreshCw,
  Sparkles,
  Terminal,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { BuildingPixelSprite } from './PixelSprites';
import { getStoredRoomSession } from './roomClient';
import { useTechEmpireStore } from './store';

type SpecValue = NonNullable<TechEmpireV1.Player['specialization']>;

const SPECIALIZATIONS: {
  value: SpecValue;
  label: string;
  tagline: string;
  icon: typeof Cpu;
  color: string;
}[] = [
  {
    value: 'hardware',
    label: 'Hardware',
    tagline: 'ชิป & โรงงาน',
    icon: Cpu,
    color: 'border-[#3B82F6] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  {
    value: 'software',
    label: 'Software',
    tagline: 'แอป & SaaS',
    icon: Terminal,
    color: 'border-[#8B5CF6] bg-[#F5F3FF] text-[#6D28D9]',
  },
  {
    value: 'cloud',
    label: 'Cloud & Data',
    tagline: 'เซิร์ฟเวอร์ & AI',
    icon: Cloud,
    color: 'border-[#0EA5E9] bg-[#F0F9FF] text-[#0369A1]',
  },
  {
    value: 'resources',
    label: 'Resources',
    tagline: 'แร่ & พลังงาน',
    icon: Mountain,
    color: 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]',
  },
];

function getInitialJoinCode(): string {
  if (typeof window === 'undefined') return '';
  const raw = new URLSearchParams(window.location.search).get('join');
  if (!raw) return '';
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 6);
}

export function RoomPortal() {
  const createLiveRoom = useTechEmpireStore((s) => s.createLiveRoom);
  const joinLiveRoom = useTechEmpireStore((s) => s.joinLiveRoom);
  const resumeStoredSession = useTechEmpireStore((s) => s.resumeStoredSession);
  const setSessionMode = useTechEmpireStore((s) => s.setSessionMode);
  const liveLoading = useTechEmpireStore((s) => s.liveLoading);

  const stored = getStoredRoomSession();
  const initialJoin = getInitialJoinCode();

  const [tab, setTab] = useState<'create' | 'join'>(initialJoin ? 'join' : 'create');
  const [displayName, setDisplayName] = useState('Founder 455');
  const [companyName, setCompanyName] = useState('CoE Nova Tech');
  const [specialization, setSpecialization] = useState<SpecValue>('hardware');

  const [mode, setMode] = useState<TechEmpireV1.Room['mode']>('classroom');
  const [maxPlayers, setMaxPlayers] = useState(40);
  const [maxTurns, setMaxTurns] = useState(12);
  const [turnDurationSec, setTurnDurationSec] = useState(25);
  const [roomCode, setRoomCode] = useState(initialJoin);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await createLiveRoom({
      schemaVersion: 1,
      mode,
      maxPlayers: mode === 'singleplayer' ? 1 : Math.max(2, Math.min(40, maxPlayers)),
      maxTurns: Math.max(1, maxTurns),
      turnDurationSec: Math.max(5, turnDurationSec),
      profile: {
        displayName: displayName.trim(),
        companyName: companyName.trim(),
        specialization,
      },
    });
  }

  async function handleJoin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    await joinLiveRoom(roomCode, {
      schemaVersion: 1,
      profile: {
        displayName: displayName.trim(),
        companyName: companyName.trim(),
        specialization,
      },
    });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      {stored && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#4ADE80] bg-gradient-to-r from-[#F0FDF4] to-[#DCFCE7] p-4 shadow-sm">
          <div>
            <div className="text-xs font-extrabold text-[#166534]">พบเซสชันห้องเดิมในแท็บนี้</div>
            <div className="font-mono-num text-xs font-bold text-[#15803D]">
              Room Code: {stored.roomCode} ({stored.roomId})
            </div>
          </div>
          <button
            type="button"
            disabled={liveLoading}
            onClick={() => void resumeStoredSession()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#16A34A] px-4 py-2 text-xs font-black text-white shadow-[0_3px_0_#14532D] transition hover:bg-[#15803D] disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>กลับเข้าห้องเดิม (Resume)</span>
          </button>
        </div>
      )}

      {initialJoin && (
        <div className="flex items-center gap-2 rounded-2xl border-2 border-[#38BDF8] bg-[#F0F9FF] px-4 py-2.5 text-xs font-bold text-[#0369A1]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#0284C7]" />
          <span>
            กรอกรหัสห้อง <strong className="font-mono-num">{initialJoin}</strong> จากลิงก์ QR
            ให้อัตโนมัติแล้ว ตั้งชื่อบริษัทแล้วกดเข้าร่วมได้เลย!
          </span>
        </div>
      )}

      <div className="overflow-hidden rounded-3xl border-2 border-[#93C5FD] bg-white shadow-[0_8px_0_rgba(15,41,66,0.12)]">
        {/* Vibrant Animated Pixel-Art Game Hero Banner */}
        <div className="relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E3A8A] to-[#0284C7] px-6 py-6 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-md">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#38BDF8]/40 bg-[#38BDF8]/20 px-3 py-0.5 text-[11px] font-extrabold text-[#7DD3FC]">
                <Sparkles className="h-3 w-3 text-[#FACC15]" />
                2D PIXEL ART TYCOON · CLASSROOM BATTLE
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white sm:text-3xl">
                1CoE: TECH EMPIRE
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#BAE6FD]">
                สร้าง Tech Campus จาก Startup สู่บริษัทเทคโนโลยีระดับโลก แข่งขันวิจัย ตลาดกลาง
                และฝ่าภัยพิบัติพร้อมเพื่อนสูงสุด 40 คน
              </p>
            </div>

            {/* Live 64x64 Animated Pixel Building Showcase */}
            <div className="flex items-end gap-2 rounded-2xl border border-white/15 bg-white/10 px-3.5 py-2.5 backdrop-blur">
              <BuildingPixelSprite type="office" status="active" animated className="h-14 w-14" />
              <BuildingPixelSprite
                type="research_lab"
                status="active"
                animated
                className="h-14 w-14"
              />
              <BuildingPixelSprite
                type="data_center"
                status="active"
                animated
                className="hidden h-14 w-28 sm:block"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
            <span className="text-[11px] font-semibold text-[#E0F2FE]">
              รองรับทั้ง Guest Join (สแกน QR เข้าได้ทันที) และบัญชี `/api/auth`
            </span>
            <button
              type="button"
              onClick={() => setSessionMode('sandbox')}
              className="game-btn-gold inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-b from-[#FACC15] to-[#F59E0B] px-3 py-1.5 text-xs font-black text-[#451A03]"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>เล่นโหมด Fixture Sandbox</span>
            </button>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 gap-2 rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => setTab('create')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                tab === 'create'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
                  : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <PlusCircle className="h-4 w-4" />
              <span>สร้างห้องใหม่ (Host)</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('join')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold transition ${
                tab === 'join'
                  ? 'bg-[#1D4ED8] text-white shadow-xs'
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
                <label className="mb-1 block text-xs font-extrabold text-[#0F2942]">
                  รหัสห้อง (6 ตัวอักษร A-Z / 0-9)
                </label>
                <input
                  type="text"
                  required
                  maxLength={6}
                  minLength={6}
                  placeholder="เช่น COE123"
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  className="font-mono-num w-full rounded-2xl border-2 border-[#93C5FD] bg-[#EFF6FF] px-4 py-3 text-center text-2xl font-black tracking-[0.25em] text-[#0F2942] uppercase focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0F2942]">
                  ชื่อผู้ก่อตั้ง (Player Name)
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-extrabold text-[#0F2942]">
                  ชื่อบริษัท (Company Name)
                </label>
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Colorful Specialization Cards */}
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#0F2942]">
                เลือกสายธุรกิจเริ่มต้น (Specialization)
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPECIALIZATIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = specialization === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setSpecialization(opt.value)}
                      className={`flex flex-col items-start rounded-2xl border-2 p-2.5 text-left transition ${
                        active
                          ? `${opt.color} ring-2 ring-[#1D4ED8]/25`
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#BFDBFE]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <div className="mt-1 text-xs font-black">{opt.label}</div>
                      <div className="text-[10px] opacity-80">{opt.tagline}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {tab === 'create' && (
              <div className="grid gap-3 rounded-2xl border-2 border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-extrabold text-[#475569]">
                    โหมดห้อง
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => {
                      const nextMode = e.target.value as TechEmpireV1.Room['mode'];
                      setMode(nextMode);
                      if (nextMode === 'singleplayer') setMaxPlayers(1);
                      else if (maxPlayers < 2) setMaxPlayers(40);
                    }}
                    className="w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-bold text-[#0F2942]"
                  >
                    <option value="classroom">Classroom Battle (2–40 คน)</option>
                    <option value="quick_match">Quick Match (2–40 คน)</option>
                    <option value="singleplayer">Singleplayer (1 คน)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#475569]">
                    จำนวนเทิร์น
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxTurns}
                    onChange={(e) => setMaxTurns(Number(e.target.value) || 12)}
                    className="font-mono-num w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-black text-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#475569]">
                    วิ/เทิร์น
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={turnDurationSec}
                    onChange={(e) => setTurnDurationSec(Number(e.target.value) || 25)}
                    className="font-mono-num w-full rounded-xl border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-black text-[#0F2942]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={liveLoading || (tab === 'join' && roomCode.length !== 6)}
              className="game-btn-primary inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-b from-[#2563EB] to-[#1D4ED8] px-4 py-3 text-sm font-black text-white disabled:opacity-45"
            >
              {tab === 'create' ? <Users className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>
                {liveLoading
                  ? 'กำลังเชื่อมต่อเซิร์ฟเวอร์...'
                  : tab === 'create'
                    ? 'สร้างห้องแข่งขัน (POST /api/rooms)'
                    : 'เข้าร่วมห้องแข่งขัน (JOIN ROOM)'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
