"use client";

import { CheckCircle2, Circle } from "lucide-react";

import { type PublishScheduleListItem } from "@/lib/computed/shooting-schedule";
import { PANE1_SECTION } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { Pane1Toggle } from "@/components/workspace/Pane1Toggle";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

type PositionPaneProps = {
  workspaceName: string;
  publishItems: PublishScheduleListItem[];
  selectedPublishId: string | null;
  onSelectPublish: (id: string) => void;
};

export function PositionPane({
  workspaceName,
  publishItems,
  selectedPublishId,
  onSelectPublish,
}: PositionPaneProps) {
  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-sidebar-border [&_[data-slot=sidebar-container]]:bg-sidebar"
    >
      <SidebarHeader className="border-b border-sidebar-border p-0">
        <div className="flex h-12 items-center justify-between gap-2 px-3 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0 group-data-[state=expanded]:px-5">
          <h2 className="truncate text-sm font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            {workspaceName}
          </h2>
          <Pane1Toggle />
        </div>
      </SidebarHeader>

      <SidebarContent className="flex flex-col px-1 py-3 group-data-[collapsible=icon]:hidden">
        <SidebarGroup className="px-1">
          <SidebarGroupLabel className="px-2 text-xs font-semibold tracking-wide text-sidebar-foreground/70 uppercase">
            {PANE1_SECTION.publishSchedule}
          </SidebarGroupLabel>
          <div className="mb-1.5 flex flex-col gap-0.5 px-2">
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <CheckCircle2
                className="size-3 text-stage-published-foreground"
                aria-hidden="true"
              />
              {PANE1_SECTION.shotLegend}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <span
                className="size-3 shrink-0 rounded-sm bg-stage-idea-muted"
                aria-hidden="true"
              />
              {PANE1_SECTION.shotMissingUrlLegend}
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
              <Circle
                className="size-3 text-stage-in-production-foreground"
                aria-hidden="true"
              />
              {PANE1_SECTION.upcomingLegend}
            </span>
          </div>
          <SidebarGroupContent>
            {publishItems.length === 0 ? (
              <p className="px-2 py-1 text-xs text-muted-foreground">
                {PANE1_SECTION.publishScheduleEmpty}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5 px-1">
                {publishItems.map((item) => {
                  const active = selectedPublishId === item.id;
                  const shotMissingUrl = item.shot && !item.hasUrl;
                  return (
                    <li key={item.id}>
                      <Tooltip>
                        <TooltipTrigger
                          render={
                            <button
                              type="button"
                              onClick={() => onSelectPublish(item.id)}
                              className={cn(
                                "flex w-full min-w-0 items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs",
                                shotMissingUrl
                                  ? "bg-stage-idea-muted hover:bg-stage-idea-muted"
                                  : active
                                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                                    : "hover:bg-sidebar-accent/60",
                                shotMissingUrl &&
                                  active &&
                                  "ring-1 ring-sidebar-ring",
                              )}
                            >
                              {item.shot ? (
                                <CheckCircle2
                                  className="size-3.5 shrink-0 text-stage-published-foreground"
                                  aria-label={
                                    shotMissingUrl
                                      ? PANE1_SECTION.shotMissingUrl
                                      : PANE1_SECTION.shot
                                  }
                                />
                              ) : (
                                <Circle
                                  className="size-3.5 shrink-0 text-stage-in-production-foreground"
                                  aria-label={PANE1_SECTION.upcoming}
                                />
                              )}
                              <span
                                className={cn(
                                  "shrink-0 tabular-nums font-medium",
                                  item.shot
                                    ? "text-stage-published-foreground"
                                    : "text-stage-in-production-foreground",
                                )}
                              >
                                {item.publishDateLabel}
                              </span>
                              <span className="min-w-0 truncate text-muted-foreground">
                                {item.title}
                              </span>
                            </button>
                          }
                        />
                        <TooltipContent side="right">
                          <p className="text-sm">{item.title}</p>
                          <p className="text-xs text-muted-foreground">
                            公開 {item.publishDate} ·{" "}
                            {shotMissingUrl
                              ? PANE1_SECTION.shotMissingUrl
                              : item.shot
                                ? PANE1_SECTION.shot
                                : PANE1_SECTION.upcoming}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </li>
                  );
                })}
              </ul>
            )}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
