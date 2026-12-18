import type { MemorialEntry, Playstyle } from '@1coe/shared';
import { BookOpen, Brain, Cpu, Gamepad2, HeartPulse, History, Trophy, Wallet } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { FinanceView } from './features/finance';
import {
  applyChoiceToRun,
  ControlDeck,
  createInitialRun,
  EventStage,
  pickChoiceByPlaystyle,
  transferBetweenAccounts,
  type EventChoice,
  type GameSpeed,
} from './features/game-engine';
import { MemorialView } from './features/memorial';
import { SouthernCodexView } from './features/southern-codex';
import { TimelineView } from './features/timeline';
import { apiRequest } from './lib/api-client';

type TabId = 'play' | 'finance' | 'timeline' | 'codex' | 'memorial';

const TABS: { id: TabId; label: string; icon: typeof Gamepad2 }[] = [
  { id: 'play', label: 'เล่นเกม', icon: Gamepad2 },
  { id: 'finance', label: 'การเงิน', icon: Wallet },
  { id: 'timeline', label: 'ประวัติ', icon: History },
  { id: 'codex', label: 'ศัพท์ใต้', icon: BookOpen },
  { id: 'memorial', label: 'ตำนาน CoE', icon: Trophy },
];

const SPEED_INTERVAL_MS: Record<Exclude<GameSpeed, 0>, number> = {
  1: 1600,
  4: 420,
  16: 120,
};

export function App() {
  const [run, setRun] = useState(() => createInitialRun());
  const [activeTab, setActiveTab] = useState<TabId>('play');
  const [speed, setSpeed] = useState<GameSpeed>(0);
  const [autoPlay, setAutoPlay] = useState(false);
  const [playstyle, setPlaystyle] = useState<Playstyle>('grind');
  const [memorials, setMemorials] = useState<MemorialEntry[]>([]);
  const [memorialsLoading, setMemorialsLoading] = useState(false);
  const [memorialsError, setMemorialsError] = useState<string | null>(null);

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
    void loadMemorials();
  }, [loadMemorials]);

  useEffect(() => {
    if (speed === 0 || !autoPlay || run.isEnded) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      setRun((prev) => {
        if (prev.isEnded || !prev.currentEvent) {
          return prev;
        }
        const choice = pickChoiceByPlaystyle(prev.currentEvent, playstyle);
        return applyChoiceToRun(prev, choice);
      });
    }, SPEED_INTERVAL_MS[speed]);

    return () => window.clearInterval(timer);
  }, [speed, autoPlay, playstyle, run.isEnded]);

  function handleSelectChoice(choice: EventChoice) {
    setRun((prev) => applyChoiceToRun(prev, choice));
  }

  function handleNewRun(seed?: string) {
    setSpeed(0);
    setRun(createInitialRun(seed));
    setActiveTab('play');
  }

  function handleToggleAutoPlay() {
    setAutoPlay((prev) => {
      const next = !prev;
      if (next && speed === 0) {
        setSpeed(1);
      }
      return next;
    });
  }

  function handleTransfer(direction: 'deposit' | 'withdraw', amount: number) {
    setRun((prev) => transferBetweenAccounts(prev, direction, amount));
  }

  function handleMemorialSubmitted(entry: MemorialEntry) {
    setMemorials((prev) => [entry, ...prev]);
    setActiveTab('memorial');
  }

  const netWorth = run.cash + run.savings;

  return (
    <div className="min-h-screen bg-[#0b0d10] pb-20 text-zinc-100 lg:pb-8">
      <header className="sticky top-0 z-20 border-b border-zinc-800/90 bg-[#0b0d10]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
              <Cpu className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold tracking-tight text-white sm:text-base">
                เกิดใหม่เป็น 1 ใน CoE
              </h1>
              <p className="font-mono-num text-[11px] text-zinc-500">v0.1 • {run.seed}</p>
            </div>
          </div>

          <div className="hidden items-center gap-1 rounded-xl border border-zinc-800 bg-[#12151b] p-1 lg:flex">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-amber-500 text-zinc-950'
                      : 'text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5 text-xs lg:hidden">
            <span className="font-mono-num inline-flex items-center gap-1 text-emerald-400">
              <HeartPulse className="h-3.5 w-3.5" />
              {run.stats.hp}
            </span>
            <span className="font-mono-num inline-flex items-center gap-1 text-amber-400">
              <Brain className="h-3.5 w-3.5" />
              {run.stats.sanity}
            </span>
            <span className="font-mono-num font-semibold text-zinc-200">
              {netWorth.toLocaleString()}฿
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-5 px-4 pt-5 lg:grid-cols-12">
        <aside className={`${activeTab === 'play' ? 'block' : 'hidden lg:block'} lg:col-span-4`}>
          <ControlDeck
            run={run}
            speed={speed}
            autoPlay={autoPlay}
            playstyle={playstyle}
            onSpeedChange={setSpeed}
            onToggleAutoPlay={handleToggleAutoPlay}
            onPlaystyleChange={setPlaystyle}
            onNewRun={handleNewRun}
          />
        </aside>

        <div className="lg:col-span-8">
          {activeTab === 'play' && (
            <div className="space-y-4">
              <EventStage
                run={run}
                playstyle={playstyle}
                onSelectChoice={handleSelectChoice}
                onNewRun={() => handleNewRun()}
                onMemorialSubmitted={handleMemorialSubmitted}
              />
              <TimelineView records={run.timeline.slice(0, 4)} />
            </div>
          )}

          {activeTab === 'finance' && (
            <FinanceView
              cash={run.cash}
              savings={run.savings}
              records={run.financeLog}
              disabled={run.isEnded}
              onTransfer={handleTransfer}
            />
          )}

          {activeTab === 'timeline' && <TimelineView records={run.timeline} />}

          {activeTab === 'codex' && <SouthernCodexView unlockedIds={run.unlockedCodexIds} />}

          {activeTab === 'memorial' && (
            <MemorialView
              entries={memorials}
              loading={memorialsLoading}
              error={memorialsError}
              onRefresh={() => void loadMemorials()}
            />
          )}
        </div>
      </main>

      <nav className="fixed right-0 bottom-0 left-0 z-20 grid grid-cols-5 border-t border-zinc-800 bg-[#0b0d10]/95 px-1 py-1.5 backdrop-blur lg:hidden">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition ${
                active ? 'text-amber-400' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
