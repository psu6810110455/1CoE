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
import { playPixelSfx } from './pixelAudio';
import { BuildingPixelSprite } from './PixelSprites';
import { getStoredRoomSession } from './roomClient';
import { useTechEmpireStore } from './store';

type SpecValue = NonNullable<TechEmpireV1.Player['specialization']>;

const SPECIALIZATIONS: {
  value: SpecValue;
  label: string;
  tagline: string;
  icon: typeof Cpu;
  activeCls: string;
}[] = [
  {
    value: 'hardware',
    label: 'Hardware',
    tagline: 'ชิป & โรงงาน',
    icon: Cpu,
    activeCls: 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]',
  },
  {
    value: 'software',
    label: 'Software',
    tagline: 'แอป & SaaS',
    icon: Terminal,
    activeCls: 'border-[#06B6D4] bg-[#ECFEFF] text-[#0E7490]',
  },
  {
    value: 'cloud',
    label: 'Cloud & Data',
    tagline: 'เซิร์ฟเวอร์ & AI',
    icon: Cloud,
    activeCls: 'border-[#1D4ED8] bg-[#EFF6FF] text-[#0F2942]',
  },
  {
    value: 'resources',
    label: 'Resources',
    tagline: 'แร่ & พลังงาน',
    icon: Mountain,
    activeCls: 'border-[#F59E0B] bg-[#FFFBEB] text-[#B45309]',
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
  const sfxEnabled = useTechEmpireStore((s) => s.sfxEnabled);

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
    playPixelSfx('click', sfxEnabled);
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
    playPixelSfx('click', sfxEnabled);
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
    <div className="mx-auto max-w-3xl space-y-3">
      {stored && (
        <div className="pt-panel flex flex-wrap items-center justify-between gap-3 bg-[#ECFDF5] px-4 py-3">
          <div>
            <div className="text-xs font-black text-[#047857]">พบเซสชันห้องเดิมในแท็บนี้</div>
            <div className="font-mono-num text-xs font-bold text-[#065F46]">
              Room Code: {stored.roomCode} ({stored.roomId})
            </div>
          </div>
          <button
            type="button"
            disabled={liveLoading}
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              void resumeStoredSession();
            }}
            className="pt-btn inline-flex items-center gap-1.5 bg-[#10B981] px-4 py-1.5 text-xs font-black text-white disabled:opacity-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>กลับเข้าห้องเดิม (Resume)</span>
          </button>
        </div>
      )}

      {initialJoin && (
        <div className="flex items-center gap-2 border-2 border-[#06B6D4] bg-[#ECFEFF] px-4 py-2 text-xs font-bold text-[#0E7490]">
          <Sparkles className="h-4 w-4 shrink-0 text-[#06B6D4]" />
          <span>
            กรอกรหัสห้อง <strong className="font-mono-num">{initialJoin}</strong> จากลิงก์ QR
            ให้อัตโนมัติแล้ว ตั้งชื่อบริษัทแล้วกดเข้าร่วมได้เลย
          </span>
        </div>
      )}

      <div className="pt-panel pt-notch relative bg-white">
        {/* Clean Pixel-Tech Hero Header */}
        <div className="border-b-2 border-[#0F2942] bg-[#0F2942] px-6 py-5 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-md">
              <span className="inline-flex items-center gap-1.5 border border-[#06B6D4]/60 bg-[#06B6D4]/15 px-2.5 py-0.5 font-mono-num text-[10px] font-bold text-[#67E8F9]">
                2D PIXEL ART TYCOON · CLASSROOM BATTLE
              </span>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white">
                1CoE: TECH EMPIRE
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                สร้าง Tech Campus จาก Startup สู่บริษัทเทคโนโลยีระดับโลก แข่งขันวิจัย ตลาดกลาง
                และฝ่าภัยพิบัติพร้อมเพื่อนสูงสุด 40 คน
              </p>
            </div>

            <div className="flex items-end gap-2 border border-white/15 bg-[#1E293B] px-3 py-2">
              <BuildingPixelSprite type="office" status="active" animated className="h-12 w-12" />
              <BuildingPixelSprite
                type="research_lab"
                status="active"
                animated
                className="h-12 w-12"
              />
              <BuildingPixelSprite
                type="data_center"
                status="active"
                animated
                className="hidden h-12 w-24 sm:block"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3">
            <span className="text-[11px] text-[#94A3B8]">
              รองรับทั้ง Guest Join (สแกน QR เข้าได้ทันที) และบัญชี CoE
            </span>
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setSessionMode('sandbox');
              }}
              className="inline-flex items-center gap-1.5 border border-[#F59E0B] bg-[#F59E0B] px-3 py-1 text-xs font-black text-[#0F2942] hover:brightness-105"
            >
              <FlaskConical className="h-3.5 w-3.5" />
              <span>เล่นโหมด Sandbox</span>
            </button>
          </div>
        </div>

        {/* Clean Tier-2 Form Body */}
        <div className="p-6">
          <div className="grid grid-cols-2 gap-1.5 border border-[#E2E8F0] bg-[#F8FAFC] p-1">
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setTab('create');
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-black transition ${
                tab === 'create'
                  ? 'bg-[#0F2942] text-white'
                  : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>สร้างห้องใหม่ (Host)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                setTab('join');
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-black transition ${
                tab === 'join'
                  ? 'bg-[#0F2942] text-white'
                  : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <DoorOpen className="h-3.5 w-3.5" />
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
                  className="font-mono-num w-full border-2 border-[#0F2942] bg-[#F8FAFC] px-4 py-2.5 text-center text-2xl font-black tracking-[0.25em] text-[#0F2942] uppercase focus:border-[#06B6D4] focus:bg-white focus:outline-none"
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
                  className="w-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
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
                  className="w-full border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F2942] focus:border-[#1D4ED8] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#0F2942]">
                สายธุรกิจเริ่มต้น (Specialization)
              </label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {SPECIALIZATIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = specialization === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        playPixelSfx('click', sfxEnabled);
                        setSpecialization(opt.value);
                      }}
                      className={`flex flex-col items-start border p-2.5 text-left transition ${
                        active
                          ? `border-2 ${opt.activeCls}`
                          : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#475569] hover:border-[#0F2942] hover:bg-white'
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
              <div className="pt-card grid gap-3 p-3.5 sm:grid-cols-4">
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
                    className="w-full border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-bold text-[#0F2942]"
                  >
                    <option value="classroom">Classroom Battle (2–40 คน)</option>
                    <option value="quick_match">Quick Match (2–40 คน)</option>
                    <option value="singleplayer">Singleplayer (1 คน)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#475569]">
                    จำนวนวัน
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={maxTurns}
                    onChange={(e) => setMaxTurns(Number(e.target.value) || 12)}
                    className="font-mono-num w-full border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-black text-[#0F2942]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-extrabold text-[#475569]">
                    วิ/วัน
                  </label>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={turnDurationSec}
                    onChange={(e) => setTurnDurationSec(Number(e.target.value) || 25)}
                    className="font-mono-num w-full border border-[#CBD5E1] bg-white px-2.5 py-2 text-xs font-black text-[#0F2942]"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={liveLoading || (tab === 'join' && roomCode.length !== 6)}
              className="pt-btn inline-flex w-full items-center justify-center gap-2 bg-[#1D4ED8] px-4 py-2.5 text-sm font-black text-white hover:bg-[#1E40AF] disabled:opacity-45"
            >
              {tab === 'create' ? <Users className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              <span>
                {liveLoading
                  ? 'กำลังเชื่อมต่อเซิร์ฟเวอร์...'
                  : tab === 'create'
                    ? 'สร้างห้องแข่งขัน'
                    : 'เข้าร่วมห้องแข่งขัน'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
