/**
 * YouTube Analytics API — チャンネル全体の登録者増減（日次）と累計。
 */

import {
  buildSubscriberHistoryRows,
  type SubscriberDailyChange,
  type SubscriberHistory,
} from "@/lib/computed/subscriber-history";
import {
  type AnalyticsReport,
  queryAnalyticsReport,
} from "@/lib/youtube/analytics-views";
import {
  channelFilterForAnalytics,
  hasYouTubeOAuth,
  readYouTubeConfig,
  refreshYouTubeAccessToken,
} from "@/lib/youtube/oauth";

/** YouTube Analytics が受け付ける十分に古い開始日（累計の起点）。 */
const LIFETIME_START_DATE = "2006-01-01";

export const DEFAULT_SUBSCRIBER_HISTORY_DAYS = 90;

export function formatJstYmd(date: Date): string {
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
}

function columnIndex(report: AnalyticsReport, name: string): number {
  return report.columnHeaders?.findIndex((h) => h.name === name) ?? -1;
}

export function readDailySubscriberRows(
  report: AnalyticsReport,
): SubscriberDailyChange[] {
  const dayIdx = columnIndex(report, "day");
  const gainedIdx = columnIndex(report, "subscribersGained");
  const lostIdx = columnIndex(report, "subscribersLost");
  if (dayIdx < 0 || gainedIdx < 0 || lostIdx < 0) return [];

  return (report.rows ?? []).flatMap((row) => {
    const date = String(row[dayIdx] ?? "");
    const gained = Number(row[gainedIdx]);
    const lost = Number(row[lostIdx]);
    if (!date || !Number.isFinite(gained) || !Number.isFinite(lost)) return [];
    return [{ date, gained, lost }];
  });
}

export function readLifetimeSubscriberNet(
  report: AnalyticsReport,
): number | null {
  const gainedIdx = columnIndex(report, "subscribersGained");
  const lostIdx = columnIndex(report, "subscribersLost");
  const row = report.rows?.[0];
  if (!row || gainedIdx < 0 || lostIdx < 0) return null;
  const gained = Number(row[gainedIdx]);
  const lost = Number(row[lostIdx]);
  if (!Number.isFinite(gained) || !Number.isFinite(lost)) return null;
  return gained - lost;
}

/** 直近 `days` 日の登録者推移（OAuth 必須）。 */
export async function fetchChannelSubscriberHistory(
  days: number = DEFAULT_SUBSCRIBER_HISTORY_DAYS,
  now: Date = new Date(),
): Promise<SubscriberHistory> {
  const config = readYouTubeConfig();
  if (!hasYouTubeOAuth(config)) {
    throw new Error(
      "YouTube Analytics API の OAuth 設定がないため、登録者推移を取得できません",
    );
  }

  const accessToken = await refreshYouTubeAccessToken(config);
  const ids = channelFilterForAnalytics(config);
  const endDate = formatJstYmd(now);
  const startDate = formatJstYmd(
    new Date(now.getTime() - (days - 1) * 24 * 60 * 60 * 1000),
  );
  const metrics = "subscribersGained,subscribersLost";

  const [dailyReport, lifetimeReport] = await Promise.all([
    queryAnalyticsReport(
      new URLSearchParams({
        ids,
        startDate,
        endDate,
        metrics,
        dimensions: "day",
        sort: "day",
      }),
      accessToken,
    ),
    queryAnalyticsReport(
      new URLSearchParams({
        ids,
        startDate: LIFETIME_START_DATE,
        endDate,
        metrics,
      }),
      accessToken,
    ),
  ]);

  const warnings: string[] = [];
  const lifetimeNet = readLifetimeSubscriberNet(lifetimeReport);
  if (lifetimeNet == null) {
    warnings.push("登録者の累計が取得できなかったため、増減のみ表示します");
  }

  const rows = buildSubscriberHistoryRows(
    readDailySubscriberRows(dailyReport),
    lifetimeNet,
  );

  return {
    rows,
    total: lifetimeNet,
    fetchedAt: now.toISOString(),
    warnings,
  };
}
