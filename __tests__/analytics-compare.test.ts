import { describe, it, expect } from "vitest";

import {
  computeCompareBenchmarks,
  computeMilestoneCompareBenchmarks,
  compareCellPendingLabel,
  compareToBenchmark,
  formatCompareCell,
  getMilestoneMetricValue,
  getPublishedCompareRows,
  getSubscribersNet,
  isCompareCellPending,
  isPublishedScheduleEntry,
  parseMetricNumber,
} from "@/lib/computed/analytics-compare";
import { EMPTY_VIDEO_ANALYTICS } from "@/lib/schema";

describe("isPublishedScheduleEntry", () => {
  const base = {
    id: "x",
    month: 7,
    kind: "slot" as const,
    slotIndex: 1,
    shootDate: "",
    shootStatus: "upcoming" as const,
    videoContent: "ネタ",
    videoTitle: "タイトル",
    thumbnailTitle: "",
    thumbnailImageUrl: "",
    publishDate: "2026-07-03",
    url: "",
    freeNote: "",
    tacticsNote: "",
    analytics: EMPTY_VIDEO_ANALYTICS,
    milestones: {},
  };

  it("公開日と URL があれば公開済み", () => {
    expect(
      isPublishedScheduleEntry({
        ...base,
        url: "https://www.youtube.com/watch?v=abc12345678",
      }),
    ).toBe(true);
  });

  it("URL なしは未公開", () => {
    expect(isPublishedScheduleEntry(base)).toBe(false);
  });

  it("フリー枠は対象外", () => {
    expect(
      isPublishedScheduleEntry({ ...base, kind: "free", url: "https://youtu.be/x" }),
    ).toBe(false);
  });
});

describe("computeCompareBenchmarks", () => {
  const rows = getPublishedCompareRows([
    {
      id: "a",
      month: 7,
      kind: "slot",
      slotIndex: 1,
      shootDate: "",
      shootStatus: "upcoming" as const,
      videoContent: "",
      videoTitle: "A",
      thumbnailTitle: "",
      thumbnailImageUrl: "",
      publishDate: "2026-07-03",
      url: "https://youtu.be/aaaaaaaaaaa",
      freeNote: "",
      tacticsNote: "",
      analytics: {
        ...EMPTY_VIDEO_ANALYTICS,
        views: "1000",
        ctrPercent: "4",
        averageViewRatePercent: "40",
      },
      milestones: {
        "7d": {
          views: "800",
          impressions: "5000",
          ctrPercent: "3.5",
          computedAt: "2026-07-11T00:00:00.000Z",
        },
      },
    },
    {
      id: "b",
      month: 7,
      kind: "slot",
      slotIndex: 2,
      shootDate: "",
      shootStatus: "upcoming" as const,
      videoContent: "",
      videoTitle: "B",
      thumbnailTitle: "",
      thumbnailImageUrl: "",
      publishDate: "2026-07-10",
      url: "https://youtu.be/bbbbbbbbbbb",
      freeNote: "",
      tacticsNote: "",
      analytics: {
        ...EMPTY_VIDEO_ANALYTICS,
        views: "2000",
        ctrPercent: "6",
        averageViewRatePercent: "50",
      },
      milestones: {},
    },
  ]);

  it("全体平均を計算する", () => {
    const bench = computeCompareBenchmarks(rows, new Date("2026-07-15"));
    expect(bench.overall.views).toBe(1500);
    expect(bench.overall.ctrPercent).toBe(5);
    expect(bench.mustReach.views).toBe(1200);
    expect(bench.thisMonthLabel).toBe("7月平均");
  });

  it("7日マイルストーン平均を計算する", () => {
    const compareRows = getPublishedCompareRows([
      {
        id: "a",
        month: 7,
        kind: "slot",
        slotIndex: 1,
        shootDate: "",
        shootStatus: "upcoming" as const,
        videoContent: "",
        videoTitle: "A",
        thumbnailTitle: "",
        thumbnailImageUrl: "",
        publishDate: "2026-07-03",
        url: "https://youtu.be/aaaaaaaaaaa",
        freeNote: "",
        tacticsNote: "",
        analytics: EMPTY_VIDEO_ANALYTICS,
        milestones: {
          "7d": {
            views: "100",
            impressions: "1000",
            ctrPercent: "2.0",
            computedAt: "",
          },
        },
      },
    ]);
    const bench = computeMilestoneCompareBenchmarks(
      compareRows,
      "7d",
      new Date("2026-07-15"),
    );
    expect(bench.overall.views).toBe(100);
    expect(getMilestoneMetricValue(compareRows[0]!.milestones, "7d", "views")).toBe(
      100,
    );
  });
});

describe("parseMetricNumber", () => {
  it("カンマとパーセントを解釈", () => {
    expect(parseMetricNumber("1,280")).toBe(1280);
    expect(parseMetricNumber("4.1%")).toBe(4.1);
  });
});

describe("compareToBenchmark", () => {
  it("平均より上なら above", () => {
    expect(compareToBenchmark(110, 100)).toBe("above");
    expect(compareToBenchmark(90, 100)).toBe("below");
  });
});

describe("isCompareCellPending", () => {
  const row = {
    id: "a",
    publishDate: "2026-06-26",
    publishLabel: "6/26(金)",
    title: "テスト",
    thumbnailImageUrl: "",
    analytics: EMPTY_VIDEO_ANALYTICS,
    milestones: {
      "24h": {
        views: "0",
        impressions: "",
        ctrPercent: "",
        computedAt: "",
      },
    },
  };
  /** 公開翌日（24h は到達・Analytics 遅延、3d は未到達） */
  const ref = new Date("2026-06-27T12:00:00+09:00");

  it("Analytics 遅延中の 0 は反映待ち", () => {
    expect(isCompareCellPending(row, "24h", ref)).toBe(true);
    expect(compareCellPendingLabel("2026-06-26", "24h", ref)).toBe(
      "analyticsLag",
    );
  });

  it("未到達ウィンドウは pending", () => {
    expect(isCompareCellPending(row, "3d", ref)).toBe(true);
    expect(compareCellPendingLabel("2026-06-26", "3d", ref)).toBe("notDue");
  });
});

describe("getSubscribersNet", () => {
  it("獲得 − 離脱を返す", () => {
    expect(
      getSubscribersNet({
        ...EMPTY_VIDEO_ANALYTICS,
        subscribersGained: "12",
        subscribersLost: "3",
      }),
    ).toBe(9);
  });

  it("両方空なら null", () => {
    expect(getSubscribersNet(EMPTY_VIDEO_ANALYTICS)).toBeNull();
  });

  it("片方だけでも計算する", () => {
    expect(
      getSubscribersNet({
        ...EMPTY_VIDEO_ANALYTICS,
        subscribersGained: "5",
      }),
    ).toBe(5);
    expect(
      getSubscribersNet({
        ...EMPTY_VIDEO_ANALYTICS,
        subscribersLost: "2",
      }),
    ).toBe(-2);
  });

  it("増減ネットは符号付きで表示する", () => {
    expect(formatCompareCell("9", "subscribersNet")).toBe("+9");
    expect(formatCompareCell("-2", "subscribersNet")).toBe("-2");
    expect(formatCompareCell("0", "subscribersNet")).toBe("0");
  });
});
