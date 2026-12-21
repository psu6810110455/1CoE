import {
  ArrowLeft,
  Brain,
  Briefcase,
  Check,
  Copy,
  Cpu,
  Dices,
  HeartPulse,
  Landmark,
  MapPin,
  Package,
  PiggyBank,
  Play,
  Sparkles,
  User,
  Users,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { ASSET_CATALOG, SOUTHERN_ITEM_CATALOG } from '../finance/data/catalog';
import { getTotalNetWorth } from '../finance/finance-engine';
import type { CharacterTrait, GameRunState } from './types';

interface OriginRevealScreenProps {
  run: GameRunState;
  playerName: string;
  onConfirmStart: () => void;
  onReroll: () => void;
  onBackHome: () => void;
}

function formatTraitBonuses(trait: CharacterTrait): string[] {
  const pills: string[] = [];
  if (trait.bonus.hp) pills.push(`HP ${trait.bonus.hp > 0 ? '+' : ''}${trait.bonus.hp}`);
  if (trait.bonus.sanity) {
    pills.push(`สติ ${trait.bonus.sanity > 0 ? '+' : ''}${trait.bonus.sanity}`);
  }
  if (trait.bonus.tech) pills.push(`CoE ${trait.bonus.tech > 0 ? '+' : ''}${trait.bonus.tech}`);
  if (trait.bonus.social) {
    pills.push(`สังคม ${trait.bonus.social > 0 ? '+' : ''}${trait.bonus.social}`);
  }
  if (trait.cashBonus) pills.push(`เงินสด +${trait.cashBonus.toLocaleString()} ฿`);
  return pills;
}

export function OriginRevealScreen({
  run,
  playerName,
  onConfirmStart,
  onReroll,
  onBackHome,
}: OriginRevealScreenProps) {
  const [copied, setCopied] = useState(false);
  const netWorth = getTotalNetWorth(run);
  const displayName = playerName.trim() || 'เฟรชชี่ CoE นิรนาม';

  const startingAssets = run.finance.assets
    .map((id) => ASSET_CATALOG.find((a) => a.id === id)?.name)
    .filter((v): v is string => Boolean(v));

  const startingItems = run.finance.items
    .map((id) => SOUTHERN_ITEM_CATALOG.find((i) => i.id === id)?.name)
    .filter((v): v is string => Boolean(v));

  async function handleCopySeed() {
    try {
      await navigator.clipboard.writeText(run.seed);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-8">
      <div className="animate-fade-in-up w-full max-w-2xl space-y-4">
        <div className="overflow-hidden rounded-2xl border border-[#DBEAFE] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DBEAFE] bg-[#EFF6FF] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                <Cpu className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#0284C7]">
                  ใบรายงานตัว • บัตรเกิดเฟรชชี่ CoE
                </p>
                <h1 className="text-lg font-bold text-[#0F2942]">{displayName}</h1>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleCopySeed()}
              className="font-mono-num inline-flex items-center gap-1.5 rounded-lg border border-[#BFDBFE] bg-white px-3 py-1.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0F766E]" />
                  <span className="text-[#0F766E]">คัดลอกแล้ว</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{run.seed}</span>
                </>
              )}
            </button>
          </div>

          <div className="space-y-5 p-5 sm:p-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                  <MapPin className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>จังหวัดบ้านเกิด</span>
                </div>
                <p className="mt-1 text-base font-bold text-[#0F2942]">จ.{run.province.name}</p>
                <p className="mt-1 text-xs text-[#64748B]">{run.province.dialectFlavor}</p>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-medium text-[#64748B]">
                  <Briefcase className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>อาชีพครอบครัว</span>
                </div>
                <p className="mt-1 text-base font-bold text-[#0F2942]">{run.occupation.name}</p>
                <p className="mt-1 text-xs text-[#64748B]">{run.occupation.description}</p>
              </div>
            </div>

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <Sparkles className="h-3.5 w-3.5 text-[#1D4ED8]" />
                <span>Traits ติดตัวที่สุ่มได้</span>
              </p>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {run.traits.map((trait) => (
                  <div
                    key={trait.id}
                    className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-3.5"
                  >
                    <p className="text-sm font-semibold text-[#0F2942]">{trait.name}</p>
                    <p className="mt-1 text-xs text-[#64748B]">{trait.description}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {formatTraitBonuses(trait).map((pill) => (
                        <span
                          key={pill}
                          className="font-mono-num rounded-md border border-[#BFDBFE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#1D4ED8]"
                        >
                          {pill}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F0FDFA] p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#0F766E]">
                  <Wallet className="h-3.5 w-3.5" />
                  <span>เงินสดตั้งต้น</span>
                </div>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#0F2942] sm:text-base">
                  {run.cash.toLocaleString()} ฿
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#EFF6FF] p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#1D4ED8]">
                  <PiggyBank className="h-3.5 w-3.5" />
                  <span>เงินเก็บตั้งต้น</span>
                </div>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#0F2942] sm:text-base">
                  {run.savings.toLocaleString()} ฿
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <div className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                  <Landmark className="h-3.5 w-3.5 text-[#0284C7]" />
                  <span>Net Worth</span>
                </div>
                <p className="font-mono-num mt-1 text-sm font-bold text-[#0F766E] sm:text-base">
                  {netWorth.toLocaleString()} ฿
                </p>
              </div>
            </div>

            {(startingAssets.length > 0 || startingItems.length > 0) && (
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#334155]">
                <Package className="h-4 w-4 text-[#0284C7]" />
                <span className="font-medium">ของติดตัวเริ่มต้น:</span>
                <span>{[...startingAssets, ...startingItems].join(', ')}</span>
              </div>
            )}

            <div>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                <User className="h-3.5 w-3.5 text-[#0284C7]" />
                <span>ค่าสถานะตั้งต้น</span>
              </p>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <StatChip
                  icon={<HeartPulse className="h-4 w-4 text-[#0F766E]" />}
                  label="HP"
                  value={run.stats.hp}
                />
                <StatChip
                  icon={<Brain className="h-4 w-4 text-[#0284C7]" />}
                  label="สติ (Sanity)"
                  value={run.stats.sanity}
                />
                <StatChip
                  icon={<Cpu className="h-4 w-4 text-[#1D4ED8]" />}
                  label="สกิล CoE"
                  value={run.stats.tech}
                />
                <StatChip
                  icon={<Users className="h-4 w-4 text-[#B45309]" />}
                  label="สังคม"
                  value={run.stats.social}
                />
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                onClick={onConfirmStart}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#1D4ED8] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1E40AF]"
              >
                <Play className="h-4 w-4" />
                <span>เริ่มดำเนินชีวิตเลย</span>
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onReroll}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#BFDBFE] bg-[#EFF6FF] px-4 py-2.5 text-xs font-semibold text-[#1D4ED8] transition hover:bg-[#DBEAFE]"
                >
                  <Dices className="h-4 w-4" />
                  <span>สุ่มต้นทุนใหม่</span>
                </button>
                <button
                  type="button"
                  onClick={onBackHome}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-xs font-semibold text-[#64748B] transition hover:bg-[#F8FAFC] hover:text-[#0F2942]"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>กลับหน้าแรก</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatChip({ icon, label, value }: { icon: React.ReactNode; label: string; value: number }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
      <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B]">
        {icon}
        <span>{label}</span>
      </div>
      <p className="font-mono-num mt-1 text-base font-bold text-[#0F2942]">{value}/100</p>
    </div>
  );
}
