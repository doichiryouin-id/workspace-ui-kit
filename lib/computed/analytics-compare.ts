/**
 * Pane 4: 公開済み動画の分析比較表。
 */

import { format } from "date-fns";
import { ja } from "date-fns/locale";

import { parseISODate } from "@/lib/computed/profile";
import { isMilestoneWindowDue, isMilestoneAnalyticsLag } from "@/lib/youtube/milestone-windows";
import {
  type CompareWindow,
  type MilestoneMap,
  type MilestoneWindow,
  type ShootingScheduleEntry,
  type VideoAnalytics,
} from "@/lib/schema";

export const COMPARE_METRICS = [
  "views",
  "impressions",
  "ctrPercent",
  "averageViewRatePercent",
  "subscribersNet",
] as const;

export const MILESTONE_COMPARE_METRICS = [
  "views",
  "impressions",
  "ctrPercent",
] as const;

export type CompareMetricKey = (typeof COMPARE_METRICS)[number];
export type MilestoneCompareMetricKey =
  (typeof MILESTONE_COMPARE_METRICS)[number];

export type CompareRow = {
  id: string;
  publishDate: string;
  publishLabel: string;
  title: string;
  thumbnailImageUrl: string;
  analytics: VideoAnalytics;
  milestones: MilestoneMap;
};

export type MetricAverages = Record<CompareMetricKey, number | null>;
export type MilestoneMetricAverages = Record<
  MilestoneCompareMetricKey,
  number | null
>;

export type CompareBenchmarks = {
  overall: MetricAverages;
  thisMonth: MetricAverages;
  prevMonth: MetricAverages;
  mustReach: MetricAverages;
  thisMonthLabel: string;
  prevMonthLabel: string;
};

export type MilestoneCompareBenchmarks = {
  overall: MilestoneMetricAverages;
  thisMonth: MilestoneMetricAverages;
  prevMonth: MilestoneMetricAverages;
  mustReach: MilestoneMetricAverages;
  thisMonthLabel: string;
  prevMonthLabel: string;
};

/** 公開済み = slot + 公開日 + YouTube URL */
export function isPublishedScheduleEntry(
  entry: ShootingScheduleEntry,
): boolean {
  return (
    entry.kind === "slot" &&
    entry.publishDate.trim() !== "" &&
    entry.url.trim() !== ""
  );
}

export function getPublishedCompareRows(
  entries: ShootingScheduleEntry[],
): CompareRow[] {
  return entries
    .filter(isPublishedScheduleEntry)
    .sort((a, b) => a.publishDate.localeCompare(b.publishDate, "ja"))
    .map((entry) => ({
      id: entry.id,
      publishDate: entry.publishDate.trim(),
      publishLabel: formatPublishLabel(entry.publishDate),
      title:
        entry.videoTitle.trim() ||
        entry.videoContent.trim() ||
        "（タイトル未入力）",
      thumbnailImageUrl: entry.thumbnailImageUrl,
      analytics: entry.analytics,
      milestones: entry.milestones ?? {},
    }));
}

function formatPublishLabel(iso: string): string {
  const d = parseISODate(iso);
  return d ? format(d, "M/d(E)", { locale: ja }) : iso;
}

export function parseMetricNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const normalized = trimmed.replace(/,/g, "").replace(/%$/, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : null;
}

/** チャンネル登録者増減ネット（獲得 − 離脱）。どちらか一方でもあれば計算。 */
export function getSubscribersNet(analytics: VideoAnalytics): number | null {
  const gained = parseMetricNumber(analytics.subscribersGained);
  const lost = parseMetricNumber(analytics.subscribersLost);
  if (gained === null && lost === null) return null;
  return (gained ?? 0) - (lost ?? 0);
}

export function getMetricValue(
  analytics: VideoAnalytics,
  key: CompareMetricKey,
): number | null {
  if (key === "subscribersNet") {
    return getSubscribersNet(analytics);
  }
  return parseMetricNumber(analytics[key]);
}

export function getMilestoneMetricValue(
  milestones: MilestoneMap,
  window: MilestoneWindow,
  key: MilestoneCompareMetricKey,
): number | null {
  const snapshot = milestones[window];
  if (!snapshot) return null;
  return parseMetricNumber(snapshot[key]);
}

export function getMetricRawForWindow(
  row: CompareRow,
  window: CompareWindow,
  key: CompareMetricKey | MilestoneCompareMetricKey,
): string {
  if (window === "lifetime") {
    if (key === "subscribersNet") {
      const n = getSubscribersNet(row.analytics);
      return n === null ? "" : String(n);
    }
    return row.analytics[key as Exclude<CompareMetricKey, "subscribersNet">] ?? "";
  }
  return row.milestones[window]?.[key as MilestoneCompareMetricKey] ?? "";
}

export function isCompareCellPending(
  row: CompareRow,
  window: CompareWindow,
  referenceDate: Date = new Date(),
): boolean {
  if (window === "lifetime") return false;
  if (!isMilestoneWindowDue(row.publishDate, window, referenceDate)) return true;
  return (
    isMilestoneAnalyticsLag(row.publishDate, window, referenceDate) &&
    isMilestoneMetricEmpty(row, window, referenceDate)
  );
}

function isMilestoneMetricEmpty(
  row: CompareRow,
  window: MilestoneWindow,
  referenceDate: Date = new Date(),
): boolean {
  const snapshot = row.milestones[window];
  if (!snapshot) return true;

  const views = parseMetricNumber(snapshot.views);
  const impressions = parseMetricNumber(snapshot.impressions);
  const ctr = parseMetricNumber(snapshot.ctrPercent);

  if (isMilestoneAnalyticsLag(row.publishDate, window, referenceDate)) {
    const viewsEmpty = views === null || views === 0;
    const impEmpty = impressions === null || impressions === 0;
    const ctrEmpty = ctr === null || ctr === 0;
    return viewsEmpty && impEmpty && ctrEmpty;
  }

  return (
    !snapshot.views.trim() &&
    !snapshot.impressions.trim() &&
    !snapshot.ctrPercent.trim()
  );
}

/** 反映待ちセル用ラベル（未到達 vs Analytics 遅延）。 */
export function compareCellPendingLabel(
  publishDate: string,
  window: CompareWindow,
  referenceDate: Date = new Date(),
): "notDue" | "analyticsLag" | null {
  if (window === "lifetime") return null;
  if (!isMilestoneWindowDue(publishDate, window, referenceDate)) return "notDue";
  if (isMilestoneAnalyticsLag(publishDate, window, referenceDate)) {
    return "analyticsLag";
  }
  return null;
}

export function computeMetricAverages(rows: CompareRow[]): MetricAverages {
  const result = {} as MetricAverages;
  for (const key of COMPARE_METRICS) {
    const values = rows
      .map((r) => getMetricValue(r.analytics, key))
      .filter((v): v is number => v !== null);
    result[key] =
      values.length > 0
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
  }
  return result;
}

export function computeMilestoneMetricAverages(
  rows: CompareRow[],
  window: MilestoneWindow,
  referenceDate: Date = new Date(),
): MilestoneMetricAverages {
  const result = {} as MilestoneMetricAverages;
  const eligible = rows.filter(
    (row) =>
      isMilestoneWindowDue(row.publishDate, window, referenceDate) &&
      !isCompareCellPending(row, window, referenceDate),
  );

  for (const key of MILESTONE_COMPARE_METRICS) {
    const values = eligible
      .map((r) => getMilestoneMetricValue(r.milestones, window, key))
      .filter((v): v is number => v !== null);
    result[key] =
      values.length > 0
        ? values.reduce((a, b) => a + b, 0) / values.length
        : null;
  }
  return result;
}

const MUST_REACH_RATIO = 0.8;

function scaleAverages(
  averages: MetricAverages,
  ratio: number,
): MetricAverages {
  const scaled = {} as MetricAverages;
  for (const key of COMPARE_METRICS) {
    scaled[key] =
      averages[key] !== null ? averages[key]! * ratio : null;
  }
  return scaled;
}

function scaleMilestoneAverages(
  averages: MilestoneMetricAverages,
  ratio: number,
): MilestoneMetricAverages {
  const scaled = {} as MilestoneMetricAverages;
  for (const key of MILESTONE_COMPARE_METRICS) {
    scaled[key] =
      averages[key] !== null ? averages[key]! * ratio : null;
  }
  return scaled;
}

function filterRowsByYearMonth(
  rows: CompareRow[],
  year: number,
  month: number,
): CompareRow[] {
  return rows.filter((row) => {
    const d = parseISODate(row.publishDate);
    if (!d) return false;
    return d.getFullYear() === year && d.getMonth() + 1 === month;
  });
}

export function computeCompareBenchmarks(
  rows: CompareRow[],
  referenceDate: Date = new Date(),
): CompareBenchmarks {
  const overall = computeMetricAverages(rows);

  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const prevMonthDate = new Date(year, month - 2, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;

  const thisMonthRows = filterRowsByYearMonth(rows, year, month);
  const prevMonthRows = filterRowsByYearMonth(rows, prevYear, prevMonth);

  return {
    overall,
    thisMonth: computeMetricAverages(thisMonthRows),
    prevMonth: computeMetricAverages(prevMonthRows),
    mustReach: scaleAverages(overall, MUST_REACH_RATIO),
    thisMonthLabel: `${month}月平均`,
    prevMonthLabel: `${prevMonth}月平均`,
  };
}

export function computeMilestoneCompareBenchmarks(
  rows: CompareRow[],
  window: MilestoneWindow,
  referenceDate: Date = new Date(),
): MilestoneCompareBenchmarks {
  const overall = computeMilestoneMetricAverages(rows, window, referenceDate);

  const year = referenceDate.getFullYear();
  const month = referenceDate.getMonth() + 1;
  const prevMonthDate = new Date(year, month - 2, 1);
  const prevYear = prevMonthDate.getFullYear();
  const prevMonth = prevMonthDate.getMonth() + 1;

  const thisMonthRows = filterRowsByYearMonth(rows, year, month);
  const prevMonthRows = filterRowsByYearMonth(rows, prevYear, prevMonth);

  return {
    overall,
    thisMonth: computeMilestoneMetricAverages(
      thisMonthRows,
      window,
      referenceDate,
    ),
    prevMonth: computeMilestoneMetricAverages(
      prevMonthRows,
      window,
      referenceDate,
    ),
    mustReach: scaleMilestoneAverages(overall, MUST_REACH_RATIO),
    thisMonthLabel: `${month}月平均`,
    prevMonthLabel: `${prevMonth}月平均`,
  };
}

export type MetricCompareTone = "above" | "below" | "neutral" | "empty";

export function compareToBenchmark(
  value: number | null,
  benchmark: number | null,
): MetricCompareTone {
  if (value === null || benchmark === null || benchmark === 0) return "empty";
  const ratio = value / benchmark;
  if (ratio >= 1.05) return "above";
  if (ratio <= 0.95) return "below";
  return "neutral";
}

export function formatCompareCell(
  raw: string,
  key: CompareMetricKey | MilestoneCompareMetricKey,
): string {
  const n = parseMetricNumber(raw);
  if (n === null) return "—";
  if (key === "ctrPercent" || key === "averageViewRatePercent") {
    return `${n.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}%`;
  }
  if (key === "subscribersNet") {
    const abs = Math.round(Math.abs(n)).toLocaleString("ja-JP");
    if (n > 0) return `+${abs}`;
    if (n < 0) return `-${abs}`;
    return "0";
  }
  return Math.round(n).toLocaleString("ja-JP");
}

export function formatAverageCell(
  value: number | null,
  key: CompareMetricKey | MilestoneCompareMetricKey,
): string {
  if (value === null) return "—";
  if (key === "ctrPercent" || key === "averageViewRatePercent") {
    return `${value.toLocaleString("ja-JP", { maximumFractionDigits: 1 })}%`;
  }
  if (key === "subscribersNet") {
    const rounded = Math.round(value);
    const abs = Math.abs(rounded).toLocaleString("ja-JP");
    if (rounded > 0) return `+${abs}`;
    if (rounded < 0) return `-${abs}`;
    return "0";
  }
  return Math.round(value).toLocaleString("ja-JP");
}
