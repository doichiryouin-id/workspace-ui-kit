/**
 * 撮影スケジュール（Pane 2）の派生計算。
 */

import { format } from "date-fns";

import { parseISODate } from "@/lib/computed/profile";
import {
  EMPTY_VIDEO_ANALYTICS,
  type ShootingScheduleEntry,
} from "@/lib/schema";

export const SHOOTING_SCHEDULE_MONTHS = [6, 7, 8, 9, 10, 11, 12] as const;
export const SLOTS_PER_MONTH = 4;

export type ShootingScheduleMonthGroup = {
  month: number;
  label: string;
  slots: ShootingScheduleEntry[];
  freeEntry: ShootingScheduleEntry | null;
  filledCount: number;
};

export type PublishScheduleListItem = {
  id: string;
  publishDate: string;
  publishDateLabel: string;
  title: string;
  month: number;
  /** Pane 2 で選んだ撮影状態（公開日だけでは判断しない）。 */
  shot: boolean;
  /** URL が入っているか（撮影済かつ未設定の強調用）。 */
  hasUrl: boolean;
};

export function monthLabel(month: number): string {
  return `${month}月`;
}

export function formatScheduleDateShort(iso: string): string {
  const d = parseISODate(iso);
  return d ? format(d, "M/d") : "—";
}

export function isShootingEntryFilled(entry: ShootingScheduleEntry): boolean {
  if (entry.kind === "free") {
    return entry.freeNote.trim() !== "";
  }
  return (
    entry.videoTitle.trim() !== "" ||
    entry.videoContent.trim() !== "" ||
    entry.shootDate.trim() !== "" ||
    entry.publishDate.trim() !== ""
  );
}

/** 既定月（6〜12）とデータ上の月をマージし、昇順で返す。 */
export function resolveScheduleMonths(
  entries: ShootingScheduleEntry[],
  baseMonths: readonly number[] = SHOOTING_SCHEDULE_MONTHS,
): number[] {
  const fromData = entries.map((e) => e.month);
  return [...new Set([...baseMonths, ...fromData])].sort((a, b) => a - b);
}

export function groupShootingScheduleByMonth(
  entries: ShootingScheduleEntry[],
  months?: readonly number[],
): ShootingScheduleMonthGroup[] {
  const resolved = months ?? resolveScheduleMonths(entries);
  return resolved.map((month) => {
    const monthEntries = entries.filter((e) => e.month === month);
    const slots = monthEntries
      .filter((e) => e.kind === "slot")
      .sort((a, b) => (a.slotIndex ?? 0) - (b.slotIndex ?? 0));
    const freeEntry =
      monthEntries.find((e) => e.kind === "free") ?? null;
    const filledCount =
      slots.filter(isShootingEntryFilled).length +
      (freeEntry && isShootingEntryFilled(freeEntry) ? 1 : 0);
    return {
      month,
      label: monthLabel(month),
      slots,
      freeEntry,
      filledCount,
    };
  });
}

/** Pane 2: 月見出しなし。全 slot を月順に並べ、フリー枠は末尾に1つだけ。 */
export function flattenShootingScheduleForPane2(
  entries: ShootingScheduleEntry[],
  months?: readonly number[],
): ShootingScheduleEntry[] {
  const groups = groupShootingScheduleByMonth(entries, months);
  const slots = groups.flatMap((group) => group.slots);
  const freeEntry = groups.map((group) => group.freeEntry).find(Boolean) ?? null;
  return freeEntry ? [...slots, freeEntry] : slots;
}

/** Pane 2 の撮影状態選択が正。公開日・撮影日では判断しない。 */
export function isScheduleEntryShot(entry: ShootingScheduleEntry): boolean {
  return (entry.shootStatus ?? "upcoming") === "shot";
}

/** Pane 1: 公開予定日 + タイトル一覧（撮影スケジュールの slot から派生）。 */
export function getPublishScheduleList(
  entries: ShootingScheduleEntry[],
): PublishScheduleListItem[] {
  return entries
    .filter((e) => e.kind === "slot" && e.publishDate.trim() !== "")
    .map((e) => ({
      id: e.id,
      publishDate: e.publishDate.trim(),
      publishDateLabel: formatScheduleDateShort(e.publishDate),
      title:
        e.videoTitle.trim() ||
        e.videoContent.trim() ||
        "（タイトル未入力）",
      month: e.month,
      shot: isScheduleEntryShot(e),
      hasUrl: e.url.trim() !== "",
    }))
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate, "ja"));
}

/** Pane 2「枠を追加」用の空 slot を1つ作る。 */
export function createEmptyShootingScheduleSlot(
  entries: ShootingScheduleEntry[],
  now: Date = new Date(),
): ShootingScheduleEntry {
  const slots = entries.filter((e) => e.kind === "slot");
  const lastSlot = slots.at(-1);
  let month = lastSlot?.month ?? now.getMonth() + 1;
  const maxIndex = slots
    .filter((e) => e.month === month)
    .reduce((max, e) => Math.max(max, e.slotIndex ?? 0), 0);

  let slotIndex = maxIndex + 1;
  if (slotIndex > 48) {
    month = month === 12 ? 1 : month + 1;
    slotIndex = 1;
  }

  return {
    id: `sch-${month}-${slotIndex}-${now.getTime()}`,
    month,
    kind: "slot",
    slotIndex,
    shootDate: "",
    shootStatus: "upcoming",
    videoContent: "",
    videoTitle: "",
    thumbnailTitle: "",
    thumbnailImageUrl: "",
    publishDate: "",
    url: "",
    freeNote: "",
    tacticsNote: "",
    analytics: { ...EMPTY_VIDEO_ANALYTICS },
    milestones: {},
  };
}
