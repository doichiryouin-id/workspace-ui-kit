import { describe, it, expect } from "vitest";

import {
  createEmptyShootingScheduleSlot,
  flattenShootingScheduleForPane2,
  getPublishScheduleList,
  groupShootingScheduleByMonth,
  isShootingEntryFilled,
  resolveScheduleMonths,
} from "@/lib/computed/shooting-schedule";
import { shootingScheduleSchema, EMPTY_VIDEO_ANALYTICS } from "@/lib/schema";

import shootingScheduleData from "@/data/shooting-schedule.json";

describe("shooting-schedule.json", () => {
  it("shootingScheduleSchema を満たす", () => {
    const result = shootingScheduleSchema.safeParse(shootingScheduleData);
    expect(result.success).toBe(true);
  });

  it("6〜12月・月4枠 + フリー枠を含む", () => {
    const groups = groupShootingScheduleByMonth(
      shootingScheduleSchema.parse(shootingScheduleData),
    );
    expect(groups).toHaveLength(7);
    expect(groups[0]?.month).toBe(6);
    expect(groups[0]?.slots).toHaveLength(8);
    expect(groups[0]?.freeEntry).not.toBeNull();
    expect(groups.reduce((n, g) => n + g.slots.length, 0)).toBe(32);
  });

  it("Pane 2 用フラット一覧は月見出しなしで slot → フリーの順", () => {
    const parsed = shootingScheduleSchema.parse(shootingScheduleData);
    const groups = groupShootingScheduleByMonth(parsed);
    const flat = flattenShootingScheduleForPane2(parsed);
    const june = groups[0]!;
    const slotCount = groups.reduce((n, g) => n + g.slots.length, 0);

    expect(flat).toHaveLength(slotCount + 1);
    expect(flat[0]?.kind).toBe("slot");
    expect(flat[0]?.slotIndex).toBe(1);
    expect(flat[slotCount]?.kind).toBe("free");
    expect(flat[slotCount - 1]?.month).toBe(12);
    expect(flat[june.slots.length - 1]?.month).toBe(6);
  });
});

describe("resolveScheduleMonths", () => {
  it("既定月にデータ上の月（例: 1月）をマージする", () => {
    const months = resolveScheduleMonths([
      {
        id: "sch-01-1",
        month: 1,
        kind: "slot",
        slotIndex: 1,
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
        analytics: EMPTY_VIDEO_ANALYTICS,
        milestones: {},
      },
    ]);
    expect(months).toContain(1);
    expect(months).toContain(6);
    expect(months[0]).toBe(1);
  });
});

describe("createEmptyShootingScheduleSlot", () => {
  it("最後の slot と同じ月で slotIndex を +1 する", () => {
    const parsed = shootingScheduleSchema.parse(shootingScheduleData);
    const created = createEmptyShootingScheduleSlot(
      parsed,
      new Date("2026-09-01T00:00:00Z"),
    );
    expect(created.kind).toBe("slot");
    expect(created.month).toBe(12);
    expect(created.slotIndex).toBe(5);
    expect(created.publishDate).toBe("");
    expect(created.id).toMatch(/^sch-12-5-/);

    const withCreated = [...parsed, created];
    const flat = flattenShootingScheduleForPane2(withCreated);
    const slots = flat.filter((e) => e.kind === "slot");
    expect(slots).toHaveLength(33);
    expect(slots.at(-1)?.id).toBe(created.id);
  });

  it("slotIndex が 48 を超えると同月を繰り上げる", () => {
    const filled = Array.from({ length: 48 }, (_, i) => ({
      id: `sch-12-${i + 1}`,
      month: 12,
      kind: "slot" as const,
      slotIndex: i + 1,
      shootDate: "",
      shootStatus: "upcoming" as const,
      videoContent: "",
      videoTitle: "",
      thumbnailTitle: "",
      thumbnailImageUrl: "",
      publishDate: "",
      url: "",
      freeNote: "",
      tacticsNote: "",
      analytics: EMPTY_VIDEO_ANALYTICS,
      milestones: {},
    }));
    const created = createEmptyShootingScheduleSlot(filled);
    expect(created.month).toBe(1);
    expect(created.slotIndex).toBe(1);
  });
});

describe("isShootingEntryFilled", () => {
  const base = {
    id: "x",
    month: 6,
    kind: "slot" as const,
    slotIndex: 1,
    shootDate: "",
    shootStatus: "upcoming" as const,
    videoContent: "",
    videoTitle: "",
    thumbnailTitle: "",
    thumbnailImageUrl: "",
    publishDate: "",
    url: "",
    freeNote: "",
    tacticsNote: "",
    analytics: EMPTY_VIDEO_ANALYTICS,
    milestones: {},
  };

  it("タイトルまたは内容があれば入力済", () => {
    expect(
      isShootingEntryFilled({ ...base, videoTitle: "テスト" }),
    ).toBe(true);
    expect(
      isShootingEntryFilled({ ...base, videoContent: "概要" }),
    ).toBe(true);
    expect(isShootingEntryFilled(base)).toBe(false);
  });
});

describe("getPublishScheduleList", () => {
  it("Pane 2 と同様、videoTitle が空なら videoContent を Pane 1 に表示する", () => {
    const list = getPublishScheduleList([
      {
        id: "sch-06-1",
        month: 6,
        kind: "slot",
        slotIndex: 1,
        shootDate: "2026-06-10",
        shootStatus: "shot",
        videoContent: "横になる時にめまいがする",
        videoTitle: "",
        thumbnailTitle: "",
        thumbnailImageUrl: "",
        publishDate: "2026-07-03",
        url: "",
        freeNote: "",
        tacticsNote: "",
        analytics: EMPTY_VIDEO_ANALYTICS,
        milestones: {},
      },
    ]);
    expect(list).toHaveLength(1);
    expect(list[0]?.title).toBe("横になる時にめまいがする");
    expect(list[0]?.publishDateLabel).toBe("7/3");
    expect(list[0]?.shot).toBe(true);
    expect(list[0]?.hasUrl).toBe(false);
  });

  it("公開日・撮影日があっても shootStatus=upcoming なら未撮影", () => {
    const list = getPublishScheduleList([
      {
        id: "sch-08-1",
        month: 8,
        kind: "slot",
        slotIndex: 1,
        shootDate: "2026-08-20",
        shootStatus: "upcoming",
        videoContent: "これから撮るネタ",
        videoTitle: "",
        thumbnailTitle: "",
        thumbnailImageUrl: "",
        publishDate: "2026-09-01",
        url: "",
        freeNote: "",
        tacticsNote: "",
        analytics: EMPTY_VIDEO_ANALYTICS,
        milestones: {},
      },
    ]);
    expect(list).toHaveLength(1);
    expect(list[0]?.shot).toBe(false);
    expect(list[0]?.publishDateLabel).toBe("9/1");
    expect(list[0]?.hasUrl).toBe(false);
  });

  it("URL が入っていれば hasUrl=true", () => {
    const list = getPublishScheduleList([
      {
        id: "sch-09-1",
        month: 9,
        kind: "slot",
        slotIndex: 1,
        shootDate: "",
        shootStatus: "shot",
        videoContent: "公開済みネタ",
        videoTitle: "",
        thumbnailTitle: "",
        thumbnailImageUrl: "",
        publishDate: "2026-09-15",
        url: "https://youtu.be/abcdefghijk",
        freeNote: "",
        tacticsNote: "",
        analytics: EMPTY_VIDEO_ANALYTICS,
        milestones: {},
      },
    ]);
    expect(list[0]?.shot).toBe(true);
    expect(list[0]?.hasUrl).toBe(true);
  });
});
