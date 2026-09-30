import { describe, expect, it } from "vitest";

import {
  buildSubscriberHistoryRows,
  collectTacticMarks,
  formatSubscriberDelta,
  mergeSubscriberTimeline,
} from "@/lib/computed/subscriber-history";
import {
  readDailySubscriberRows,
  readLifetimeSubscriberNet,
} from "@/lib/youtube/fetch-channel-subscribers";
import { shootingScheduleEntrySchema } from "@/lib/schema";

function entry(overrides: Record<string, unknown>) {
  return shootingScheduleEntrySchema.parse({
    id: "sch-7-1",
    month: 7,
    slotIndex: 1,
    ...overrides,
  });
}

describe("buildSubscriberHistoryRows", () => {
  it("最終日の累計から各日の登録者数を逆算する", () => {
    const rows = buildSubscriberHistoryRows(
      [
        { date: "2026-07-02", gained: 5, lost: 1 },
        { date: "2026-07-01", gained: 3, lost: 0 },
        { date: "2026-07-03", gained: 0, lost: 2 },
      ],
      100,
    );

    expect(rows.map((r) => [r.date, r.net, r.total])).toEqual([
      ["2026-07-01", 3, 98],
      ["2026-07-02", 4, 102],
      ["2026-07-03", -2, 100],
    ]);
  });

  it("累計がないときは total を null にする", () => {
    const rows = buildSubscriberHistoryRows(
      [{ date: "2026-07-01", gained: 2, lost: 1 }],
      null,
    );
    expect(rows[0]).toMatchObject({ net: 1, total: null });
  });
});

describe("collectTacticMarks", () => {
  it("公開日と工夫メモがある枠だけを新しい順に返す", () => {
    const marks = collectTacticMarks([
      entry({
        id: "a",
        publishDate: "2026-07-03",
        tacticsNote: "テロップ多め",
        videoTitle: "めまい",
      }),
      entry({ id: "b", publishDate: "2026-07-10", tacticsNote: "" }),
      entry({ id: "c", publishDate: "", tacticsNote: "冒頭で結論" }),
      entry({
        id: "d",
        publishDate: "2026-07-17",
        tacticsNote: "冒頭で結論",
        videoContent: "腰痛",
      }),
    ]);

    expect(marks).toEqual([
      { id: "d", date: "2026-07-17", text: "冒頭で結論", title: "腰痛" },
      { id: "a", date: "2026-07-03", text: "テロップ多め", title: "めまい" },
    ]);
  });
});

describe("mergeSubscriberTimeline", () => {
  const rows = buildSubscriberHistoryRows(
    [
      { date: "2026-07-01", gained: 3, lost: 0 },
      { date: "2026-07-02", gained: 5, lost: 1 },
    ],
    50,
  );

  it("工夫した公開日を推移の行に添える", () => {
    const marks = [
      { id: "a", date: "2026-07-02", text: "BGMなし", title: "t" },
    ];
    const timeline = mergeSubscriberTimeline(rows, marks, "2026-07-05");
    expect(timeline.map((t) => t.date)).toEqual(["2026-07-02", "2026-07-01"]);
    expect(timeline[0]!.marks).toHaveLength(1);
    expect(timeline[0]!.row?.total).toBe(50);
  });

  it("集計前の直近の公開日は行として残し、未来の予定日は除く", () => {
    const marks = [
      { id: "a", date: "2026-07-04", text: "直近", title: "t" },
      { id: "b", date: "2026-07-20", text: "未来", title: "t" },
      { id: "c", date: "2026-06-01", text: "範囲外", title: "t" },
    ];
    const timeline = mergeSubscriberTimeline(rows, marks, "2026-07-05");
    expect(timeline.map((t) => t.date)).toEqual([
      "2026-07-04",
      "2026-07-02",
      "2026-07-01",
    ]);
    expect(timeline[0]!.row).toBeNull();
  });
});

describe("YouTube Analytics レポートの読み取り", () => {
  it("日次の増減を読む", () => {
    const rows = readDailySubscriberRows({
      columnHeaders: [
        { name: "day" },
        { name: "subscribersGained" },
        { name: "subscribersLost" },
      ],
      rows: [
        ["2026-07-01", 3, 1],
        ["2026-07-02", 0, 0],
      ],
    });
    expect(rows).toEqual([
      { date: "2026-07-01", gained: 3, lost: 1 },
      { date: "2026-07-02", gained: 0, lost: 0 },
    ]);
  });

  it("累計の増加−減少を読む", () => {
    expect(
      readLifetimeSubscriberNet({
        columnHeaders: [
          { name: "subscribersGained" },
          { name: "subscribersLost" },
        ],
        rows: [[1200, 150]],
      }),
    ).toBe(1050);
    expect(readLifetimeSubscriberNet({ rows: [] })).toBeNull();
  });
});

describe("formatSubscriberDelta", () => {
  it("符号付きで表示する", () => {
    expect(formatSubscriberDelta(12)).toBe("+12");
    expect(formatSubscriberDelta(-3)).toBe("-3");
    expect(formatSubscriberDelta(0)).toBe("±0");
  });
});
