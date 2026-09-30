"use client";

/**
 * グローバルヘッダーのチャンネル登録者数と日次推移。
 * 工夫メモのある動画の公開日には、推移の数字の下にメモを並べる。
 */

import { useEffect, useState } from "react";
import { ChevronDown, RefreshCw } from "lucide-react";

import { cn } from "@/lib/utils";
import { formatScheduleDateShort } from "@/lib/computed/shooting-schedule";
import {
  collectTacticMarks,
  formatSubscriberDelta,
  mergeSubscriberTimeline,
  type SubscriberHistory as SubscriberHistoryData,
} from "@/lib/computed/subscriber-history";
import { SUBSCRIBER_HISTORY } from "@/lib/labels";
import { type ShootingScheduleEntry } from "@/lib/schema";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";

type LoadState =
  | { status: "loading" }
  | { status: "ready"; data: SubscriberHistoryData }
  | { status: "error"; message: string };

function todayJst(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Tokyo" });
}

function deltaTone(amount: number): string {
  if (amount > 0) return "text-primary";
  if (amount < 0) return "text-destructive";
  return "text-muted-foreground";
}

async function requestSubscriberHistory(
  signal?: AbortSignal,
): Promise<LoadState> {
  try {
    const res = await fetch("/api/youtube-analytics/subscribers", {
      cache: "no-store",
      signal,
    });
    const json = (await res.json()) as
      | SubscriberHistoryData
      | { error?: string };
    if (!res.ok || !("rows" in json)) {
      throw new Error(
        ("error" in json && json.error) || "登録者推移の取得に失敗しました",
      );
    }
    return { status: "ready", data: json };
  } catch (err) {
    return {
      status: "error",
      message:
        err instanceof Error ? err.message : "登録者推移の取得に失敗しました",
    };
  }
}

export function SubscriberHistory({
  shootingSchedule,
}: {
  shootingSchedule: ShootingScheduleEntry[];
}) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    requestSubscriberHistory(controller.signal).then((next) => {
      if (!controller.signal.aborted) setState(next);
    });
    return () => controller.abort();
  }, []);

  const reload = () => {
    setState({ status: "loading" });
    void requestSubscriberHistory().then(setState);
  };

  const marks = collectTacticMarks(shootingSchedule);
  const data = state.status === "ready" ? state.data : null;
  const rows = data?.rows ?? [];
  const timeline = mergeSubscriberTimeline(rows, marks, todayJst());
  const latest = rows.at(-1) ?? null;
  const markCount = timeline.reduce((n, item) => n + item.marks.length, 0);

  return (
    <div className="flex shrink-0 items-center gap-1.5 text-[11px]">
      <span className="text-muted-foreground">{SUBSCRIBER_HISTORY.label}</span>
      <span className="font-semibold tabular-nums">
        {data?.total != null ? data.total.toLocaleString("ja-JP") : "—"}
      </span>
      {latest ? (
        <span className={cn("tabular-nums", deltaTone(latest.net))}>
          {formatSubscriberDelta(latest.net)}
        </span>
      ) : null}

      <Popover>
        <PopoverTrigger
          render={
            <Button
              variant="ghost"
              size="xs"
              aria-label={SUBSCRIBER_HISTORY.title}
            >
              {SUBSCRIBER_HISTORY.trigger}
              {markCount > 0 ? (
                <Badge variant="secondary" size="xs">
                  {SUBSCRIBER_HISTORY.tacticsCount} {markCount}
                </Badge>
              ) : null}
              <ChevronDown data-icon="inline-end" />
            </Button>
          }
        />
        <PopoverContent
          align="end"
          className="w-[min(24rem,calc(100vw-1.5rem))]"
        >
          <PopoverHeader>
            <div className="flex items-center justify-between gap-2">
              <PopoverTitle>{SUBSCRIBER_HISTORY.title}</PopoverTitle>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={SUBSCRIBER_HISTORY.retry}
                disabled={state.status === "loading"}
                onClick={reload}
              >
                <RefreshCw
                  className={cn(state.status === "loading" && "animate-spin")}
                />
              </Button>
            </div>
            <PopoverDescription>
              {SUBSCRIBER_HISTORY.description}
            </PopoverDescription>
          </PopoverHeader>

          {state.status === "error" ? (
            <p role="alert" className="text-xs text-destructive">
              {state.message}
            </p>
          ) : null}
          {data?.warnings.map((warning) => (
            <p key={warning} className="text-xs text-muted-foreground">
              {warning}
            </p>
          ))}

          <ul className="flex max-h-80 flex-col overflow-y-auto text-xs">
            {state.status === "loading" && timeline.length === 0 ? (
              <li className="py-2 text-muted-foreground">
                {SUBSCRIBER_HISTORY.loading}
              </li>
            ) : timeline.length === 0 ? (
              <li className="py-2 text-muted-foreground">
                {SUBSCRIBER_HISTORY.empty}
              </li>
            ) : (
              timeline.map((item) => (
                <li
                  key={item.date}
                  className="flex flex-col gap-1 border-b border-border/60 py-1.5 last:border-0"
                >
                  <div className="flex items-baseline justify-between gap-3 tabular-nums">
                    <span className="text-muted-foreground">
                      {formatScheduleDateShort(item.date)}
                    </span>
                    <span className="flex items-baseline gap-1.5">
                      {item.marks.length > 0 ? (
                        <Badge variant="secondary" size="xs">
                          {SUBSCRIBER_HISTORY.tacticsCount}
                        </Badge>
                      ) : null}
                      <span>
                        {item.row?.total != null
                          ? item.row.total.toLocaleString("ja-JP")
                          : "—"}
                      </span>
                      {item.row ? (
                        <span className={deltaTone(item.row.net)}>
                          {formatSubscriberDelta(item.row.net)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                  {item.marks.map((mark) => (
                    <p
                      key={mark.id}
                      className="min-w-0 whitespace-pre-wrap text-foreground"
                    >
                      <span className="text-muted-foreground">
                        {mark.title || SUBSCRIBER_HISTORY.untitled}：
                      </span>
                      {mark.text}
                    </p>
                  ))}
                </li>
              ))
            )}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}
