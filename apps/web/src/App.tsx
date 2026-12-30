import type { MemorialEntry, PlayerProfile, Playstyle } from '@1coe/shared';
import {
  BellRing,
  BookOpen,
  Brain,
  Cloud,
  Cpu,
  FastForward,
  Flame,
  Gamepad2,
  HeartPulse,
  History,
  Home,
  Pause,
  Play,
  Shield,
  SkipForward,
  Sparkles,
  Trophy,
  Wallet,
  Zap,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AuthView } from './features/auth';
import { FinanceView } from './features/finance';
import { getTotalNetWorth } from './features/finance/finance-engine';
import {
  ControlDeck,
  EventStage,
  OriginRevealScreen,
  useGameStore,
  WelcomeScreen,
  type GameRunState,
  type GameSpeed,
} from './features/game-engine';
import { MemorialView } from './features/memorial';
import { SouthernCodexView } from './features/southern-codex';
import { TechEmpireView } from './features/tech-empire';
import { TimelineView } from './features/timeline';
import { apiRequest, clearAuthToken, getAuthToken } from './lib/api-client';

type TabId = 'play' | 'finance' | 'timeline' | 'codex' | 'memorial' | 'account';

const TABS: { id: TabId; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'play', label: 'เล่นเกม', icon: Gamepad2 },
  { id: 'finance', label: 'การเงิน', icon: Wallet },
  { id: 'timeline', label: 'ประวัติ', icon: History },
  { id: 'codex', label: 'ศัพท์ใต้', icon: BookOpen },
  { id: 'memorial', label: 'ตำนาน CoE', icon: Trophy },
  { id: 'account', label: 'คลาวด์', icon: Cloud },
];

const SPEEDS: { value: GameSpeed; label: string }[] = [
  { value: 0, label: '0x' },
  { value: 1, label: '1x' },
  { value: 2, label: '2x' },
  { value: 4, label: '4x' },
  { value: 8, label: '8x' },
  { value: 16, label: '16x' },
];

const PLAYSTYLES: { value: Playstyle; label: string; icon: typeof Shield }[] = [
  { value: 'safe', label: 'สายเซฟ', icon: Shield },
  { value: 'grind', label: 'ปั่น CoE', icon: Cpu },
  { value: 'yolo', label: 'ซิ่งวัดดวง', icon: Flame },
  { value: 'trait-driven', label: 'ตาม Trait', icon: Sparkles },
];

const SPEED_CONFIG: Record<Exclude<GameSpeed, 0>, { intervalMs: number; batchSize: number }> = {
  1: { intervalMs: 1400, batchSize: 1 },
  2: { intervalMs: 700, batchSize: 1 },
  4: { intervalMs: 350, batchSize: 1 },
  8: { intervalMs: 220, batchSize: 2 },
  16: { intervalMs: 160, batchSize: 4 },
};

export function App() {
  const appStage = useGameStore((s) => s.appStage);
  const playerName = useGameStore((s) => s.playerName);
  const run = useGameStore((s) => s.run);
  const speed = useGameStore((s) => s.speed);
  const autoPlay = useGameStore((s) => s.autoPlay);
  const playstyle = useGameStore((s) => s.playstyle);
  const smartAutoPause = useGameStore((s) => s.smartAutoPause);
  const rollNewOrigin = useGameStore((s) => s.rollNewOrigin);
  const beginPlaying = useGameStore((s) => s.beginPlaying);
  const resumeSavedRun = useGameStore((s) => s.resumeSavedRun);
  const goToWelcome = useGameStore((s) => s.goToWelcome);
  const setSpeed = useGameStore((s) => s.setSpeed);
  const toggleAutoPlay = useGameStore((s) => s.toggleAutoPlay);
  const setPlaystyle = useGameStore((s) => s.setPlaystyle);
  const toggleSmartAutoPause = useGameStore((s) => s.toggleSmartAutoPause);
  const chooseOption = useGameStore((s) => s.chooseOption);
  const skipToNextEvent = useGameStore((s) => s.skipToNextEvent);
  const runAutoBatch = useGameStore((s) => s.runAutoBatch);
  const transferFunds = useGameStore((s) => s.transferFunds);
  const setAutoSaveRate = useGameStore((s) => s.setAutoSaveRate);
  const buyInvestment = useGameStore((s) => s.buyInvestment);
  const sellInvestment = useGameStore((s) => s.sellInvestment);
  const borrowDebt = useGameStore((s) => s.borrowDebt);
  const repayDebt = useGameStore((s) => s.repayDebt);
  const buyAsset = useGameStore((s) => s.buyAsset);
  const buySouthernItem = useGameStore((s) => s.buySouthernItem);
  const clearPauseReason = useGameStore((s) => s.clearPauseReason);
  const loadRunFromCloud = useGameStore((s) => s.loadRunFromCloud);
  const setPlayerName = useGameStore((s) => s.setPlayerName);

  const [appMode, setAppMode] = useState<'tech-empire' | 'life-sim'>('tech-empire');
  const [activeTab, setActiveTab] = useState<TabId>('play');
  const [currentUser, setCurrentUser] = useState<PlayerProfile | null>(null);
  const [memorials, setMemorials] = useState<MemorialEntry[]>([]);
  const [memorialsLoading, setMemorialsLoading] = useState(false);
  const [memorialsError, setMemorialsError] = useState<string | null>(null);

  useEffect(() => {
    if (!getAuthToken()) return;
    apiRequest<PlayerProfile>('/auth/me')
      .then((user) => {
        setCurrentUser(user);
        setPlayerName(user.displayName);
      })
      .catch(() => {
        clearAuthToken();
        setCurrentUser(null);
      });
  }, [setPlayerName]);

  const loadMemorials = useCallback(async () => {
    setMemorialsLoading(true);
    setMemorialsError(null);
    try {
      const data = await apiRequest<MemorialEntry[]>('/memorials');
      setMemorials(data);
    } catch (err: unknown) {
      setMemorialsError(err instanceof Error ? err.message : 'ไม่สามารถโหลดกำแพงตำนานได้');
    } finally {
      setMemorialsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (appMode !== 'life-sim') return;
    void loadMemorials();
  }, [appMode, loadMemorials]);

  useEffect(() => {
    if (appStage !== 'playing' || speed === 0 || !autoPlay || run.isEnded) {
      return undefined;
    }
    const { intervalMs, batchSize } = SPEED_CONFIG[speed];
    const timer = window.setInterval(() => {
      runAutoBatch(batchSize);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [appStage, speed, autoPlay, run.isEnded, runAutoBatch]);

  function handleMemorialSubmitted(entry: MemorialEntry) {
    setMemorials((prev) => [entry, ...prev]);
    setActiveTab('memorial');
  }

  function handleTriggerNewRun(seed?: string) {
    rollNewOrigin(seed);
    setActiveTab('play');
  }

  function handleAuthChange(user: PlayerProfile | null) {
    setCurrentUser(user);
    if (user) {
      setPlayerName(user.displayName);
    }
  }

  function handleLoadCloudRun(cloudRun: GameRunState, name?: string) {
    loadRunFromCloud(cloudRun, name);
    setActiveTab('play');
  }

  const hasActiveSave = run.turn > 1 && !run.isEnded;
  const savedSummary = `จ.${run.province.name} • อายุ ${run.age} ปี`;

  if (appMode === 'tech-empire') {
    return <TechEmpireView onOpenLegacyGame={() => setAppMode('life-sim')} />;
  }

  if (appStage === 'welcome') {
    return (
      <div>
        <div className="border-b border-[#DBEAFE] bg-[#EFF6FF] px-4 py-2 text-center">
          <button
            type="button"
            onClick={() => setAppMode('tech-empire')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1D4ED8] px-3 py-1 text-xs font-bold text-white shadow-xs transition hover:bg-[#1E40AF]"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>เปิดหน้า 1CoE: Tech Empire (A-001 Fixture Preview)</span>
          </button>
        </div>
        <WelcomeScreen
          initialPlayerName={currentUser?.displayName || playerName}
          currentUser={currentUser}
          currentRun={run}
          hasActiveSave={hasActiveSave}
          savedSummary={savedSummary}
          memorials={memorials}
          memorialsLoading={memorialsLoading}
          memorialsError={memorialsError}
          onRefreshMemorials={() => void loadMemorials()}
          onAuthChange={handleAuthChange}
          onLoadCloudRun={handleLoadCloudRun}
          onStartRoll={(seed, name) => {
            rollNewOrigin(seed, name);
            setActiveTab('play');
          }}
          onResumeSave={() => {
            resumeSavedRun();
            setActiveTab('play');
          }}
        />
      </div>
    );
  }

  if (appStage === 'origin-reveal') {
    return (
      <OriginRevealScreen
        run={run}
        playerName={playerName}
        onConfirmStart={() => {
          beginPlaying();
          setActiveTab('play');
        }}
        onReroll={() => rollNewOrigin()}
        onBackHome={goToWelcome}
      />
    );
  }

  const netWorth = getTotalNetWorth(run);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-20 text-[#334155] lg:pb-10">
      <header className="sticky top-0 z-20 border-b border-[#E2E8F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={goToWelcome}
              title="กลับหน้าแรก"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              <Cpu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-sm font-bold tracking-tight text-[#0F2942] sm:text-base">
                เกิดใหม่เป็น 1 ใน CoE
              </h1>
              <p className="font-mono-num truncate text-[11px] text-[#64748B]">{run.seed}</p>
            </div>
          </div>

          <div className="hidden items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-1 lg:flex">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'bg-[#1D4ED8] text-white shadow-xs'
                      : 'text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#1D4ED8]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 text-xs lg:hidden">
            <span
              className={`font-mono-num inline-flex items-center gap-1 font-semibold ${
                run.stats.hp <= 25 ? 'text-[#DC2626]' : 'text-[#0F766E]'
              }`}
            >
              <HeartPulse className="h-3.5 w-3.5" />
              {run.stats.hp}
            </span>
            <span className="font-mono-num inline-flex items-center gap-1 font-semibold text-[#0284C7]">
              <Brain className="h-3.5 w-3.5" />
              {run.stats.sanity}
            </span>
            <span
              className={`font-mono-num font-bold ${
                netWorth >= 0 ? 'text-[#0F2942]' : 'text-[#DC2626]'
              }`}
            >
              {netWorth.toLocaleString()}฿
            </span>
          </div>

          <button
            type="button"
            onClick={goToWelcome}
            className="hidden items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#64748B] transition hover:border-[#BFDBFE] hover:text-[#1D4ED8] lg:inline-flex"
          >
            <Home className="h-3.5 w-3.5" />
            <span>หน้าแรก</span>
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 pt-4">
        <div className="rounded-2xl border border-[#DBEAFE] bg-white p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {SPEEDS.map((item) => {
                const active = speed === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    disabled={run.isEnded}
                    onClick={() => setSpeed(item.value)}
                    className={`font-mono-num inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                      active
                        ? 'border-[#1D4ED8] bg-[#1D4ED8] text-white'
                        : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#334155] hover:border-[#BFDBFE] hover:text-[#1D4ED8]'
                    }`}
                  >
                    {item.value === 0 ? (
                      <Pause className="h-3 w-3" />
                    ) : item.value === 1 ? (
                      <Play className="h-3 w-3" />
                    ) : (
                      <FastForward className="h-3 w-3" />
                    )}
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                disabled={run.isEnded}
                onClick={skipToNextEvent}
                className="inline-flex items-center gap-1 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] px-2.5 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE] disabled:opacity-40"
              >
                <SkipForward className="h-3.5 w-3.5" />
                <span>ข้ามเหตุการณ์</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={run.isEnded}
                onClick={toggleAutoPlay}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                  autoPlay
                    ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#B45309]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:text-[#0F2942]'
                }`}
              >
                <Zap className="h-3.5 w-3.5" />
                <span>{autoPlay ? 'Auto: ON' : 'Auto: OFF'}</span>
              </button>

              <div className="flex flex-wrap items-center gap-1">
                {PLAYSTYLES.map((style) => {
                  const Icon = style.icon;
                  const active = playstyle === style.value;
                  return (
                    <button
                      key={style.value}
                      type="button"
                      onClick={() => setPlaystyle(style.value)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                          : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-[#BFDBFE] hover:text-[#0F2942]'
                      }`}
                    >
                      <Icon className="h-3 w-3" />
                      <span>{style.label}</span>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={toggleSmartAutoPause}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                  smartAutoPause
                    ? 'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]'
                    : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]'
                }`}
              >
                <BellRing className="h-3 w-3" />
                <span>Smart Pause: {smartAutoPause ? 'ON' : 'OFF'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 pt-4 lg:grid-cols-12">
        <aside className={`${activeTab === 'play' ? 'block' : 'hidden lg:block'} lg:col-span-4`}>
          <ControlDeck run={run} playerName={playerName} onNewRun={handleTriggerNewRun} />
        </aside>

        <div className="min-w-0 lg:col-span-8">
          {activeTab === 'play' && (
            <div className="space-y-4">
              <EventStage
                run={run}
                defaultPlayerName={playerName}
                playstyle={playstyle}
                speed={speed}
                onSelectChoice={chooseOption}
                onNewRun={() => handleTriggerNewRun()}
                onMemorialSubmitted={handleMemorialSubmitted}
                onDismissPause={clearPauseReason}
              />
              <TimelineView records={run.timeline.slice(0, 4)} compact />
            </div>
          )}

          {activeTab === 'finance' && (
            <FinanceView
              run={run}
              onTransfer={transferFunds}
              onAutoSaveRateChange={setAutoSaveRate}
              onBuyInvestment={buyInvestment}
              onSellInvestment={sellInvestment}
              onBorrowDebt={borrowDebt}
              onRepayDebt={repayDebt}
              onBuyAsset={buyAsset}
              onBuyItem={buySouthernItem}
            />
          )}

          {activeTab === 'timeline' && (
            <TimelineView records={run.timeline} lifeHistory={run.lifeHistory} />
          )}

          {activeTab === 'codex' && <SouthernCodexView unlockedIds={run.unlockedCodexIds} />}

          {activeTab === 'memorial' && (
            <MemorialView
              entries={memorials}
              loading={memorialsLoading}
              error={memorialsError}
              onRefresh={() => void loadMemorials()}
            />
          )}

          {activeTab === 'account' && (
            <AuthView
              currentUser={currentUser}
              currentRun={run}
              onAuthChange={handleAuthChange}
              onLoadCloudRun={handleLoadCloudRun}
            />
          )}
        </div>
      </main>

      <nav className="fixed right-0 bottom-0 left-0 z-20 grid grid-cols-6 border-t border-[#E2E8F0] bg-white/95 px-1 py-1.5 shadow-sm backdrop-blur lg:hidden">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1.5 text-[11px] font-semibold transition ${
                active ? 'bg-[#EFF6FF] text-[#1D4ED8]' : 'text-[#64748B] hover:text-[#0F2942]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
