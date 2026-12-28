import type {
  AuthSessionResponse,
  CommunityPlayersResponse,
  GameSaveRecord,
  GameSaveSummary,
  HealthStatusResponse,
  PlayerProfile,
} from '@1coe/shared';
import {
  Cloud,
  CloudDownload,
  CloudUpload,
  Database,
  Globe,
  LogIn,
  LogOut,
  RefreshCw,
  Server,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, clearAuthToken, setAuthToken } from '../../lib/api-client';
import { getTotalNetWorth } from '../finance/finance-engine';
import type { GameRunState } from '../game-engine/types';

interface AuthViewProps {
  currentUser: PlayerProfile | null;
  currentRun: GameRunState;
  onAuthChange: (user: PlayerProfile | null) => void;
  onLoadCloudRun: (run: GameRunState, playerName?: string) => void;
}

export function AuthView({
  currentUser,
  currentRun,
  onAuthChange,
  onLoadCloudRun,
}: AuthViewProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [studentId, setStudentId] = useState('6810110455');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [slotName, setSlotName] = useState('main');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [saves, setSaves] = useState<GameSaveSummary[]>([]);
  const [savesLoading, setSavesLoading] = useState(false);
  const [community, setCommunity] = useState<CommunityPlayersResponse | null>(null);
  const [health, setHealth] = useState<HealthStatusResponse | null>(null);

  const loadSaves = useCallback(async () => {
    if (!currentUser) {
      setSaves([]);
      return;
    }
    setSavesLoading(true);
    try {
      const list = await apiRequest<GameSaveSummary[]>('/saves');
      setSaves(list);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการเซฟบนคลาวด์ได้');
    } finally {
      setSavesLoading(false);
    }
  }, [currentUser]);

  const loadMeta = useCallback(async () => {
    const [playersRes, healthRes] = await Promise.allSettled([
      apiRequest<CommunityPlayersResponse>('/auth/players'),
      apiRequest<HealthStatusResponse>('/health'),
    ]);
    if (playersRes.status === 'fulfilled') setCommunity(playersRes.value);
    if (healthRes.status === 'fulfilled') setHealth(healthRes.value);
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  useEffect(() => {
    void loadSaves();
  }, [loadSaves]);

  async function handleAuthSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const body =
        mode === 'register'
          ? { studentId: studentId.trim(), displayName: displayName.trim(), password }
          : { studentId: studentId.trim(), password };

      const session = await apiRequest<AuthSessionResponse>(endpoint, {
        method: 'POST',
        body: JSON.stringify(body),
      });
      setAuthToken(session.token);
      onAuthChange(session.user);
      setPassword('');
      setNotice(
        mode === 'register'
          ? `สมัครสมาชิกสำเร็จ ยินดีต้อนรับ ${session.user.displayName}!`
          : `เข้าสู่ระบบสำเร็จ (${session.user.displayName})`,
      );
      void loadMeta();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถเข้าสู่ระบบได้');
    } finally {
      setSubmitting(false);
    }
  }

  function handleLogout() {
    clearAuthToken();
    onAuthChange(null);
    setSaves([]);
    setNotice('ออกจากระบบแล้ว');
  }

  async function handleCloudSave() {
    if (!currentUser) return;
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const cleanSlot = slotName.trim() || 'main';
      await apiRequest<GameSaveSummary>(`/saves/${encodeURIComponent(cleanSlot)}`, {
        method: 'PUT',
        body: JSON.stringify({
          seed: currentRun.seed,
          province: currentRun.province.name,
          age: currentRun.age,
          turn: currentRun.turn,
          netWorth: getTotalNetWorth(currentRun),
          isEnded: currentRun.isEnded,
          stateJson: currentRun,
        }),
      });
      setNotice(`บันทึกเซฟช่อง "${cleanSlot}" ขึ้นคลาวด์สำเร็จ!`);
      await loadSaves();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'บันทึกเซฟไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCloudLoad(targetSlot: string) {
    setSubmitting(true);
    setError(null);
    setNotice(null);
    try {
      const record = await apiRequest<GameSaveRecord>(`/saves/${encodeURIComponent(targetSlot)}`);
      onLoadCloudRun(record.stateJson as unknown as GameRunState, currentUser?.displayName);
      setNotice(`โหลดเซฟช่อง "${targetSlot}" เรียบร้อย!`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'โหลดเซฟไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDeleteSlot(targetSlot: string) {
    setSubmitting(true);
    setError(null);
    try {
      await apiRequest<{ deleted: boolean }>(`/saves/${encodeURIComponent(targetSlot)}`, {
        method: 'DELETE',
      });
      setNotice(`ลบเซฟช่อง "${targetSlot}" แล้ว`);
      await loadSaves();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'ลบเซฟไม่สำเร็จ');
    } finally {
      setSubmitting(false);
    }
  }

  const webHost = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

  return (
    <section className="animate-fade-in-up space-y-4">
      {/* Hybrid Cloud Architecture Live Status */}
      <div className="rounded-2xl border border-[#DBEAFE] bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cloud className="h-4 w-4 text-[#1D4ED8]" />
            <h2 className="text-sm font-bold text-[#0F2942]">Hybrid Cloud Status</h2>
          </div>
          <button
            type="button"
            onClick={() => void loadMeta()}
            className="inline-flex items-center gap-1 rounded-lg border border-[#DBEAFE] bg-[#EFF6FF] px-2.5 py-1 text-[11px] font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
          >
            <RefreshCw className="h-3 w-3" />
            <span>รีเฟรช</span>
          </button>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
              <Globe className="h-3.5 w-3.5 text-[#0284C7]" />
              <span>Frontend (Vercel / Web)</span>
            </div>
            <p className="font-mono-num mt-1 truncate text-xs font-bold text-[#0F2942]">{webHost}</p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
              <Server className="h-3.5 w-3.5 text-[#1D4ED8]" />
              <span>API Backend</span>
            </div>
            <p className="font-mono-num mt-1 truncate text-xs font-bold text-[#0F2942]">
              {health?.hybridCloud?.apiProvider ?? 'offline'}
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#64748B]">
              <Database className="h-3.5 w-3.5 text-[#0F766E]" />
              <span>Database</span>
            </div>
            <p className="font-mono-num mt-1 truncate text-xs font-bold text-[#0F766E]">
              {health?.hybridCloud?.dbProvider ?? 'unknown'}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 text-xs font-medium text-[#DC2626]">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-xl border border-[#99F6E4] bg-[#F0FDFA] p-3 text-xs font-medium text-[#0F766E]">
          {notice}
        </div>
      )}

      {/* Multiuser Auth & Cloud Saves */}
      {!currentUser ? (
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">บัญชีผู้เล่น Multiuser</h3>
              <p className="text-xs text-[#64748B]">
                เข้าสู่ระบบเพื่อซิงค์เซฟเกมขึ้นคลาวด์ (Neon Postgres) และเล่นต่อข้ามอุปกรณ์ได้
              </p>
            </div>
            <div className="flex rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-md px-2.5 py-1 transition ${
                  mode === 'login' ? 'bg-[#1D4ED8] text-white' : 'text-[#64748B]'
                }`}
              >
                เข้าสู่ระบบ
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`rounded-md px-2.5 py-1 transition ${
                  mode === 'register' ? 'bg-[#1D4ED8] text-white' : 'text-[#64748B]'
                }`}
              >
                สมัครใหม่
              </button>
            </div>
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">
                รหัสนักศึกษา (10 หลัก)
              </label>
              <input
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                maxLength={10}
                required
                placeholder="6810110455"
                className="font-mono-num w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            {mode === 'register' && (
              <div>
                <label className="mb-1 block text-xs font-medium text-[#334155]">ชื่อในเกม</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  required
                  placeholder="เช่น พี่บ่าว CoE#68"
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] outline-none focus:border-[#1D4ED8] focus:bg-white"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-medium text-[#334155]">
                รหัสผ่าน (อย่างน้อย 6 ตัวอักษร)
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                minLength={6}
                maxLength={64}
                required
                placeholder="••••••••"
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F2942] outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-50"
            >
              {mode === 'register' ? (
                <UserPlus className="h-4 w-4" />
              ) : (
                <LogIn className="h-4 w-4" />
              )}
              <span>{mode === 'register' ? 'สมัครสมาชิก & เข้าสู่ระบบ' : 'เข้าสู่ระบบ'}</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                <UserCheck className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-[#0F2942]">{currentUser.displayName}</p>
                <p className="font-mono-num text-xs text-[#0284C7]">
                  {currentUser.studentId} • {currentUser.cohort}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-semibold text-[#334155] hover:border-[#FECACA] hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>ออกจากระบบ</span>
            </button>
          </div>

          {/* Cloud Save Controls */}
          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2942]">Cloud Save Slots</h3>
              <button
                type="button"
                onClick={() => void loadSaves()}
                disabled={savesLoading}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${savesLoading ? 'animate-spin' : ''}`} />
                <span>รีเฟรชเซฟ</span>
              </button>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                value={slotName}
                onChange={(e) => setSlotName(e.target.value)}
                maxLength={40}
                placeholder="ชื่อช่องเซฟ เช่น main, slot2"
                className="font-mono-num flex-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F2942] outline-none focus:border-[#1D4ED8] focus:bg-white"
              />
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleCloudSave()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1E40AF] disabled:opacity-50"
              >
                <CloudUpload className="h-4 w-4" />
                <span>บันทึกชีวิตปัจจุบันขึ้นคลาวด์</span>
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {saves.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#CBD5E1] p-4 text-center text-xs text-[#64748B]">
                  ยังไม่มีเซฟบนคลาวด์ กดปุ่มด้านบนเพื่อบันทึกชีวิตปัจจุบัน
                </p>
              ) : (
                saves.map((save) => (
                  <div
                    key={save.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3"
                  >
                    <div className="min-w-0">
                      <p className="font-mono-num text-xs font-bold text-[#0F2942]">
                        [{save.slotName}] จ.{save.province} • อายุ {save.age} ปี (Turn {save.turn})
                      </p>
                      <p className="font-mono-num text-[11px] text-[#64748B]">
                        ทรัพย์สินสุทธิ {save.netWorth.toLocaleString()} ฿ • SEED: {save.seed}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleCloudLoad(save.slotName)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] hover:bg-[#DBEAFE]"
                      >
                        <CloudDownload className="h-3.5 w-3.5" />
                        <span>โหลด</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => void handleDeleteSlot(save.slotName)}
                        className="rounded-lg border border-[#E2E8F0] bg-white p-1.5 text-[#64748B] hover:border-[#FECACA] hover:text-[#DC2626]"
                        title="ลบเซฟ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Multiuser Community Roster */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#0284C7]" />
            <h3 className="text-sm font-bold text-[#0F2942]">ผู้เล่น CoE ในระบบ</h3>
          </div>
          <span className="font-mono-num rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-bold text-[#1D4ED8]">
            {community?.totalUsers ?? 0} บัญชี
          </span>
        </div>

        {community && community.recentPlayers.length > 0 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {community.recentPlayers.map((player, idx) => (
              <span
                key={`${player.displayName}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1 text-xs font-medium text-[#334155]"
              >
                <span className="h-2 w-2 rounded-full bg-[#10B981]" />
                <span>{player.displayName}</span>
                <span className="font-mono-num text-[10px] text-[#64748B]">({player.cohort})</span>
              </span>
            ))}
          </div>
        ) : (
          <p className="mt-2 text-xs text-[#64748B]">
            ยังไม่มีบัญชีที่ลงทะเบียน สมัครเป็นคนแรกของรุ่นได้เลย!
          </p>
        )}
      </div>
    </section>
  );
}
