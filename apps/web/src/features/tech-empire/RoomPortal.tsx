import type { TechEmpireV1 } from '@1coe/shared';
import { ChevronDown, Minus, Plus, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { LiveCampusBackdrop } from './LiveCampusBackdrop';
import { playPixelSfx } from './pixelAudio';
import { BuildingPixelSprite, PixelIcon } from './PixelSprites';
import { getStoredRoomSession } from './roomClient';
import { useTechEmpireStore } from './store';

type SpecValue = NonNullable<TechEmpireV1.Player['specialization']>;

const SPECIALIZATIONS: {
  value: SpecValue;
  label: string;
  tagline: string;
  building: TechEmpireV1.Building['type'];
  accent: string;
}[] = [
  {
    value: 'hardware',
    label: 'Hardware',
    tagline: 'ชิป & โรงงาน',
    building: 'factory',
    accent: '#2563EB',
  },
  {
    value: 'software',
    label: 'Software',
    tagline: 'แอป & SaaS',
    building: 'office',
    accent: '#06B6D4',
  },
  {
    value: 'cloud',
    label: 'Cloud & Data',
    tagline: 'เซิร์ฟเวอร์ & AI',
    building: 'data_center',
    accent: '#7C3AED',
  },
  {
    value: 'resources',
    label: 'Resources',
    tagline: 'แร่ & พลังงาน',
    building: 'mine',
    accent: '#F59E0B',
  },
];

const ROOM_MODES: { value: TechEmpireV1.Room['mode']; label: string; short: string }[] = [
  { value: 'classroom', label: 'Classroom Battle (2–40 คน)', short: 'Classroom (2–40)' },
  { value: 'quick_match', label: 'Quick Match (2–40 คน)', short: 'Quick Match' },
  { value: 'singleplayer', label: 'Singleplayer (1 คน)', short: 'เดี่ยว (1 คน)' },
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
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [maxPlayers, setMaxPlayers] = useState(40);
  const [maxTurns, setMaxTurns] = useState(12);
  const [turnDurationSec, setTurnDurationSec] = useState(25);
  const [roomCode, setRoomCode] = useState(initialJoin);

  const selectedModeMeta = ROOM_MODES.find((m) => m.value === mode) ?? ROOM_MODES[0];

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
    <div className="px-ui-root relative flex min-h-[calc(100vh-44px)] flex-col items-center justify-center px-3 py-3">
      <LiveCampusBackdrop />

      <div className="relative z-10 w-full max-w-[680px]">
        {/* Game Title Logo Bar + Quick Sandbox CTA */}
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-[#142233]/85 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#67E8F9] border border-[#4A709C]">
              <PixelIcon name="ico_map" size={13} />
              <span className="px-font-pixel">2D PIXEL ART TYCOON</span>
            </div>
            <h1
              className="px-font-pixel mt-1 text-2xl font-bold tracking-wide text-white sm:text-3xl"
              style={{ textShadow: '3px 3px 0 #142233, -1px -1px 0 #142233' }}
            >
              1CoE: <span className="text-[#FBBF24]">TECH EMPIRE</span>
            </h1>
            <p className="mt-0.5 text-xs font-medium text-[#CBD5E1] drop-shadow-[1px_1px_0_#142233]">
              สร้าง Tech Campus พิกเซล แข่งขันวิจัย ตลาดกลาง และฝ่าภัยพิบัติพร้อมเพื่อนสูงสุด 40 คน
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setSessionMode('sandbox');
            }}
            className="px-btn-gold !border-[6px] !px-3.5 !py-1.5 text-xs shadow-[3px_3px_0_#142233]"
          >
            <PixelIcon name="ico_play" size={14} />
            <span>เล่นเดี่ยว (Sandbox)</span>
          </button>
        </div>

        {/* Optional Stored Session Resume Strip */}
        {stored && (
          <div className="px-panel-dark mb-2.5 flex flex-wrap items-center justify-between gap-2 !border-[6px] !px-3 !py-1.5 text-xs shadow-[3px_3px_0_#142233]">
            <div className="flex items-center gap-2">
              <PixelIcon name="ico_check" size={14} />
              <span className="font-bold text-[#4ADE80]">พบห้องเดิม:</span>
              <span className="px-font-pixel text-[#FBBF24]">{stored.roomCode}</span>
            </div>
            <button
              type="button"
              disabled={liveLoading}
              onClick={() => {
                playPixelSfx('click', sfxEnabled);
                void resumeStoredSession();
              }}
              className="px-btn-blue !border-[4px] !px-2.5 !py-0.5 text-[11px]"
            >
              <RefreshCw className="h-3 w-3" />
              <span>กลับเข้าห้องเดิม</span>
            </button>
          </div>
        )}

        {initialJoin && (
          <div className="px-panel-dark mb-2.5 flex items-center gap-2 !border-[6px] !px-3 !py-1.5 text-xs text-[#67E8F9]">
            <PixelIcon name="ico_check" size={14} />
            <span>
              กรอกรหัสห้อง <strong className="px-font-pixel text-[#FBBF24]">{initialJoin}</strong>{' '}
              จาก QR ให้อัตโนมัติแล้ว
            </span>
          </div>
        )}

        {/* Pixel File Tabs Row */}
        <div className="flex items-end gap-1.5 px-2">
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setTab('create');
            }}
            className={`flex items-center gap-1.5 !border-[6px] !border-b-0 !px-4 !py-1.5 text-xs font-bold transition ${
              tab === 'create' ? 'px-tab-active' : 'px-tab-idle hover:text-white'
            }`}
          >
            <PixelIcon name="ico_build" size={15} />
            <span>สร้างห้องใหม่</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playPixelSfx('click', sfxEnabled);
              setTab('join');
            }}
            className={`flex items-center gap-1.5 !border-[6px] !border-b-0 !px-4 !py-1.5 text-xs font-bold transition ${
              tab === 'join' ? 'px-tab-active' : 'px-tab-idle hover:text-white'
            }`}
          >
            <PixelIcon name="ico_map" size={15} />
            <span>ใส่รหัสห้อง</span>
          </button>
        </div>

        {/* Centered New Game Panel (.px-panel-light) */}
        <form
          onSubmit={tab === 'create' ? handleCreate : handleJoin}
          className="px-panel-light relative space-y-3.5 !border-[10px] !p-4 shadow-[4px_4px_0_#142233]"
        >
          {/* Room Code Input (Join Tab) */}
          {tab === 'join' && (
            <div>
              <label className="mb-1 block text-xs font-bold text-[#142233]">
                รหัสห้อง 6 หลัก (Room Code)
              </label>
              <div className="px-slot !border-[6px] !p-0 focus-within:outline focus-within:outline-2 focus-within:outline-[#38BDF8]">
                <input
                  type="text"
                  required
                  maxLength={6}
                  minLength={6}
                  placeholder="COE123"
                  value={roomCode}
                  onChange={(e) =>
                    setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))
                  }
                  className="px-font-pixel w-full bg-transparent px-3 py-2 text-center text-xl font-bold tracking-[0.28em] text-[#142233] uppercase focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* Founder & Company Inputs */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#142233]">
                <PixelIcon name="ico_worker" size={14} />
                <span>ชื่อผู้ก่อตั้ง</span>
              </label>
              <div className="px-slot !border-[6px] !p-0 focus-within:ring-2 focus-within:ring-[#38BDF8]">
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full bg-transparent px-2.5 py-1.5 text-sm font-bold text-[#142233] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 flex items-center gap-1 text-xs font-bold text-[#142233]">
                <PixelIcon name="ico_build" size={14} />
                <span>ชื่อบริษัท</span>
              </label>
              <div className="px-slot !border-[6px] !p-0 focus-within:ring-2 focus-within:ring-[#38BDF8]">
                <input
                  type="text"
                  required
                  maxLength={40}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full bg-transparent px-2.5 py-1.5 text-sm font-bold text-[#142233] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 4 Class-Selection Specialization Badge Cards with Real 64x64 Building Sprites */}
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-xs font-bold text-[#142233]">สายธุรกิจเริ่มต้น</span>
              <span className="text-[11px] font-semibold text-[#475569]">
                เลือกสายธุรกิจที่ถนัดเพื่อรับโบนัสเริ่มต้น
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SPECIALIZATIONS.map((opt) => {
                const active = specialization === opt.value;
                const isWide = opt.building === 'factory' || opt.building === 'data_center';
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setSpecialization(opt.value);
                    }}
                    className={`relative flex flex-col items-center !border-[6px] !px-1.5 !pt-2 !pb-1.5 text-center transition ${
                      active ? 'px-slot-selected' : 'px-slot hover:brightness-105'
                    }`}
                  >
                    {/* Signature Class Accent Stripe */}
                    <span
                      className="absolute top-0 right-1 left-1 h-1"
                      style={{ backgroundColor: opt.accent }}
                    />

                    {/* Pixel SELECTED Badge */}
                    {active && (
                      <span className="px-font-pixel absolute -top-2 right-1 bg-[#142233] px-1 py-0.5 text-[8px] text-[#38BDF8]">
                        SELECTED
                      </span>
                    )}

                    {/* Real 64x64 Animated Pixel Building Sprite */}
                    <div className="flex h-12 w-full items-center justify-center">
                      <BuildingPixelSprite
                        type={opt.building}
                        status="active"
                        animated={active}
                        className={isWide ? 'h-10 w-20' : 'h-11 w-11'}
                      />
                    </div>

                    <div className="mt-1 text-xs font-bold text-[#142233]">{opt.label}</div>
                    <div className="text-[10px] font-semibold text-[#475569]">{opt.tagline}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Room Settings Row: Custom Pixel Dropdown + Custom Pixel Steppers */}
          {tab === 'create' && (
            <div className="grid gap-2.5 sm:grid-cols-12">
              {/* Custom Pixel Dropdown */}
              <div className="relative sm:col-span-6">
                <label className="mb-1 block text-[11px] font-bold text-[#334155]">โหมดห้อง</label>
                <button
                  type="button"
                  onClick={() => {
                    playPixelSfx('click', sfxEnabled);
                    setModeMenuOpen((v) => !v);
                  }}
                  className="px-slot flex w-full items-center justify-between !border-[6px] !px-2.5 !py-1.5 text-left text-xs font-bold text-[#142233]"
                >
                  <span className="truncate">{selectedModeMeta.label}</span>
                  <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#475569]" />
                </button>
                {modeMenuOpen && (
                  <div className="px-panel-dark absolute right-0 bottom-full left-0 z-30 mb-1 space-y-1 !border-[6px] !p-1 shadow-[3px_3px_0_#142233]">
                    {ROOM_MODES.map((m) => (
                      <button
                        key={m.value}
                        type="button"
                        onClick={() => {
                          playPixelSfx('click', sfxEnabled);
                          setMode(m.value);
                          if (m.value === 'singleplayer') setMaxPlayers(1);
                          else if (maxPlayers < 2) setMaxPlayers(40);
                          setModeMenuOpen(false);
                        }}
                        className={`w-full !border-[4px] !px-2 !py-1 text-left text-xs ${
                          mode === m.value ? 'px-btn-gold' : 'px-btn-slate'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Pixel Stepper: Max Turns (จำนวนวัน) */}
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold text-[#334155]">จำนวนวัน</label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="ลดจำนวนวัน"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setMaxTurns((v) => Math.max(3, v - 1));
                    }}
                    className="px-btn-light h-8 w-7 !border-[4px] !p-0"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <div className="px-slot px-font-num flex h-8 flex-1 items-center justify-center !border-[5px] !p-0 text-xs font-bold text-[#142233]">
                    {maxTurns}
                  </div>
                  <button
                    type="button"
                    aria-label="เพิ่มจำนวนวัน"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setMaxTurns((v) => Math.min(50, v + 1));
                    }}
                    className="px-btn-light h-8 w-7 !border-[4px] !p-0"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {/* Pixel Stepper: Turn Duration (วิ/วัน) */}
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-bold text-[#334155]">วิ/วัน</label>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="ลดวินาทีต่อวัน"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setTurnDurationSec((v) => Math.max(10, v - 5));
                    }}
                    className="px-btn-light h-8 w-7 !border-[4px] !p-0"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <div className="px-slot px-font-num flex h-8 flex-1 items-center justify-center !border-[5px] !p-0 text-xs font-bold text-[#142233]">
                    {turnDurationSec}s
                  </div>
                  <button
                    type="button"
                    aria-label="เพิ่มวินาทีต่อวัน"
                    onClick={() => {
                      playPixelSfx('click', sfxEnabled);
                      setTurnDurationSec((v) => Math.min(180, v + 5));
                    }}
                    className="px-btn-light h-8 w-7 !border-[4px] !p-0"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer Action Row: Compact Tactile Game CTA */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t-2 border-[#D4DDE7] pt-3">
            <span className="text-[11px] font-semibold text-[#475569]">
              {tab === 'create'
                ? 'รองรับ Guest Join สแกน QR เข้าห้องได้ทันที'
                : 'ขอรหัสห้อง 6 หลักจาก Host แล้วกดเข้าร่วม'}
            </span>
            <button
              type="submit"
              disabled={liveLoading || (tab === 'join' && roomCode.length !== 6)}
              className={`!border-[6px] !px-5 !py-1.5 text-sm shadow-[2px_2px_0_#142233] ${
                tab === 'create' ? 'px-btn-blue' : 'px-btn-gold'
              }`}
            >
              <PixelIcon name="ico_play" size={15} />
              <span>
                {liveLoading
                  ? 'กำลังเชื่อมต่อ...'
                  : tab === 'create'
                    ? 'เปิดห้องแข่งขัน'
                    : 'เข้าร่วมห้องแข่งขัน'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
