import type { MemorialEntry, PlayerProfile } from '@1coe/shared';
import {
  ChevronDown,
  ChevronUp,
  Cloud,
  Cpu,
  Dices,
  FastForward,
  LineChart,
  MapPin,
  Play,
  Sparkles,
  Trophy,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { AuthView } from '../auth';
import { MemorialView } from '../memorial';
import type { GameRunState } from './types';

interface WelcomeScreenProps {
  initialPlayerName: string;
  currentUser: PlayerProfile | null;
  currentRun: GameRunState;
  hasActiveSave: boolean;
  savedSummary: string;
  memorials: MemorialEntry[];
  memorialsLoading: boolean;
  memorialsError: string | null;
  onRefreshMemorials: () => void;
  onAuthChange: (user: PlayerProfile | null) => void;
  onLoadCloudRun: (run: GameRunState, playerName?: string) => void;
  onStartRoll: (seed?: string, playerName?: string) => void;
  onResumeSave: () => void;
}

const HIGHLIGHTS = [
  {
    icon: MapPin,
    title: 'สุ่มเกิด 14 จังหวัดภาคใต้',
    desc: 'จับคู่ 8 อาชีพครอบครัวและ 2 Traits ติดตัวไม่ซ้ำแบบ',
  },
  {
    icon: Wallet,
    title: 'บริหารเงินเก็บ & พอร์ตลงทุน',
    desc: 'ตั้ง Auto-Save ลงทุนกิจการแดนใต้และรับมือราคายาง-ปาล์ม',
  },
  {
    icon: FastForward,
    title: 'โหมด Auto & เร่งเวลา 16x',
    desc: 'เลือกนิสัยอัตโนมัติพร้อม Smart Auto-Pause หยุดเมื่อเจอจุดเปลี่ยน',
  },
  {
    icon: LineChart,
    title: 'ไทม์ไลน์ & กราฟเส้นชีวิต',
    desc: 'ย้อนดูทุกการตัดสินใจและจารึกชื่อบนกำแพงตำนาน CoE',
  },
];

export function WelcomeScreen({
  initialPlayerName,
  currentUser,
  currentRun,
  hasActiveSave,
  savedSummary,
  memorials,
  memorialsLoading,
  memorialsError,
  onRefreshMemorials,
  onAuthChange,
  onLoadCloudRun,
  onStartRoll,
  onResumeSave,
}: WelcomeScreenProps) {
  const [nameDraft, setNameDraft] = useState(initialPlayerName);
  const [seedDraft, setSeedDraft] = useState('');
  const [showSeed, setShowSeed] = useState(false);
  const [showMemorials, setShowMemorials] = useState(false);
  const [showAccount, setShowAccount] = useState(false);

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onStartRoll(seedDraft.trim() || undefined, nameDraft.trim());
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="animate-fade-in-up w-full max-w-xl space-y-5">
        <div className="rounded-2xl border border-[#DBEAFE] bg-white p-6 shadow-sm sm:p-8">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8]">
              <Cpu className="h-6 w-6" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#0284C7]">
                <Sparkles className="h-3 w-3" />
                Southern CoE Life Simulation
              </span>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F2942] sm:text-3xl">
                เกิดใหม่เป็น 1 ใน CoE
              </h1>
            </div>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-[#64748B]">
            จำลองเส้นทางชีวิตเด็กวิศวกรรมคอมพิวเตอร์แดนใต้ ตั้งแต่วัยเด็ก 14 จังหวัด ฝ่าฟันแล็บและ One Night Miracle
            ที่หาดใหญ่ จนถึงวัยทำงานและเกษียณอย่างตำนาน
          </p>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                >
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#EFF6FF] text-[#1D4ED8]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#0F2942]">{item.title}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-[#64748B]">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">
                ชื่อผู้เล่น (ไม่บังคับ)
              </label>
              <div className="flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5 focus-within:border-[#1D4ED8] focus-within:bg-white">
                <User className="h-4 w-4 shrink-0 text-[#64748B]" />
                <input
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={40}
                  placeholder="เช่น น้องบ่าว CoE#68"
                  className="w-full bg-transparent text-sm text-[#0F2942] placeholder:text-[#94A3B8] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowSeed((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0284C7] hover:text-[#1D4ED8]"
              >
                <Dices className="h-3.5 w-3.5" />
                <span>กรอก Seed Code เพื่อเล่นชีวิตเดียวกับเพื่อน</span>
                {showSeed ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>

              {showSeed && (
                <div className="mt-2 flex items-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 px-3 py-2.5 focus-within:border-[#1D4ED8] focus-within:bg-white">
                  <Dices className="h-4 w-4 shrink-0 text-[#0284C7]" />
                  <input
                    value={seedDraft}
                    onChange={(e) => setSeedDraft(e.target.value)}
                    maxLength={32}
                    placeholder="เช่น COE-2026-HYI (เว้นว่างเพื่อสุ่มใหม่)"
                    className="font-mono-num w-full bg-transparent text-xs text-[#0F2942] placeholder:text-[#64748B] focus:outline-none"
                  />
                </div>
              )}
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF]"
            >
              <Dices className="h-4 w-4" />
              <span>สุ่มชะตาชีวิต & เริ่มเกม</span>
            </button>
          </form>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            {hasActiveSave && (
              <button
                type="button"
                onClick={onResumeSave}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
              >
                <Play className="h-3.5 w-3.5" />
                <span className="truncate">เล่นต่อจากเซฟเดิม ({savedSummary})</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onRefreshMemorials();
                setShowMemorials(true);
              }}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#334155] transition hover:border-[#BFDBFE] hover:bg-[#F8FAFC] hover:text-[#1D4ED8]"
            >
              <Trophy className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>กำแพงตำนาน CoE</span>
            </button>
            <button
              type="button"
              onClick={() => setShowAccount(true)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              <Cloud className="h-3.5 w-3.5" />
              <span className="truncate">
                {currentUser ? `${currentUser.displayName} (คลาวด์)` : 'เข้าสู่ระบบ / เซฟคลาวด์'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {showAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/40 p-4 backdrop-blur-xs">
          <div className="animate-fade-in-up max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Cloud className="h-5 w-5 text-[#1D4ED8]" />
                <h2 className="text-base font-bold text-[#0F2942]">บัญชี Multiuser & Hybrid Cloud</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowAccount(false)}
                className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:text-[#0F2942]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AuthView
              currentUser={currentUser}
              currentRun={currentRun}
              onAuthChange={(user) => {
                onAuthChange(user);
                if (user) setNameDraft(user.displayName);
              }}
              onLoadCloudRun={(cloudRun, name) => {
                setShowAccount(false);
                onLoadCloudRun(cloudRun, name);
              }}
            />
          </div>
        </div>
      )}

      {showMemorials && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F2942]/40 p-4 backdrop-blur-xs">
          <div className="animate-fade-in-up max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#DBEAFE] bg-[#F8FAFC] p-4 shadow-xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-5 w-5 text-[#1D4ED8]" />
                <h2 className="text-base font-bold text-[#0F2942]">กำแพงตำนาน CoE</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowMemorials(false)}
                className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:text-[#0F2942]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <MemorialView
              entries={memorials}
              loading={memorialsLoading}
              error={memorialsError}
              onRefresh={onRefreshMemorials}
            />
          </div>
        </div>
      )}
    </div>
  );
}
