/**
 * チャンネル登録者推移（日次）と、工夫した動画の公開日マーク。
 */

import { type ShootingScheduleEntry } from "@/lib/schema";

export type SubscriberDailyChange = {
  /** YYYY-MM-DD */
  date: string;
  gained: number;
  lost: number;
};

export type SubscriberHistoryRow = SubscriberDailyChange & {
  net: number;
  /** その日の終わり時点の登録者数。累計が取れないときは null。 */
  total: number | null;
};

export type SubscriberHistory = {
  rows: SubscriberHistoryRow[];
  /** 最新時点の登録者数（増加−減少の累計）。 */
  total: number | null;
  fetchedAt: string;
  warnings: string[];
};

export type TacticMark = {
  id: string;
  date: string;
  text: string;
  title: string;
};

/**
 * 日次の増減と、最終日までの累計（増加−減少）から各日の登録者数を逆算する。
 * 返り値は日付の昇順。
 */
export function buildSubscriberHistoryRows(
  daily: SubscriberDailyChange[],
  lifetimeNet: number | null,
): SubscriberHistoryRow[] {
  const sorted = [...daily].sort((a, b) => a.date.localeCompare(b.date));
  const rows: SubscriberHistoryRow[] = new Array(sorted.length);
  let running = lifetimeNet;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const day = sorted[i]!;
    const net = day.gained - day.lost;
    rows[i] = { ...day, net, total: running };
    if (running != null) running -= net;
  }
  return rows;
}

/** 公開日と工夫メモの両方がある枠を、公開日の新しい順に返す。 */
export function collectTacticMarks(
  entries: ShootingScheduleEntry[],
): TacticMark[] {
  return entries
    .flatMap((entry) => {
      const date = entry.publishDate.trim();
      const text = entry.tacticsNote?.trim() ?? "";
      if (!date || !text) return [];
      return [
        {
          id: entry.id,
          date,
          text,
          title: entry.videoTitle.trim() || entry.videoContent.trim(),
        },
      ];
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export type SubscriberTimelineItem = {
  date: string;
  row: SubscriberHistoryRow | null;
  marks: TacticMark[];
};

/**
 * 推移の行と工夫マークを日付でまとめる（新しい順）。
 * 集計がまだ届いていない直近の公開日も、工夫した日は行として残す（未来の予定日は除く）。
 */
export function mergeSubscriberTimeline(
  rows: SubscriberHistoryRow[],
  marks: TacticMark[],
  today: string,
): SubscriberTimelineItem[] {
  const rowByDate = new Map(rows.map((row) => [row.date, row]));
  const oldest = rows[0]?.date;
  const dates = new Set(rows.map((row) => row.date));
  for (const mark of marks) {
    if (mark.date > today) continue;
    if (!oldest || mark.date >= oldest) dates.add(mark.date);
  }

  return [...dates]
    .sort((a, b) => b.localeCompare(a))
    .map((date) => ({
      date,
      row: rowByDate.get(date) ?? null,
      marks: marks.filter((mark) => mark.date === date),
    }));
}

export function formatSubscriberDelta(amount: number): string {
  const abs = Math.abs(amount).toLocaleString("ja-JP");
  if (amount > 0) return `+${abs}`;
  if (amount < 0) return `-${abs}`;
  return "±0";
}
