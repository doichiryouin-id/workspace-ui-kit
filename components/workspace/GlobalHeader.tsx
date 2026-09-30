"use client";

import { Settings } from "lucide-react";

import { type Channel, type ShootingScheduleEntry } from "@/lib/schema";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { SettingsDialogContent } from "@/components/workspace/SettingsDialog";
import { SubscriberHistory } from "@/components/workspace/SubscriberHistory";

type GlobalHeaderProps = {
  workspaceName: string;
  selectionTitle: string;
  channels: Channel[];
  shootingSchedule: ShootingScheduleEntry[];
  onAddChannel: (name: string) => void;
  onDeleteChannel: (deptId: string) => void;
};

export function GlobalHeader({
  workspaceName,
  selectionTitle,
  channels,
  shootingSchedule,
  onAddChannel,
  onDeleteChannel,
}: GlobalHeaderProps) {
  return (
    <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border bg-background px-3">
      <Breadcrumb
        className="min-w-0 flex-1 overflow-hidden"
        aria-label="パンくず"
      >
        <BreadcrumbList className="flex-nowrap text-[11px]">
          <BreadcrumbItem className="shrink-0">
            <BreadcrumbLink>{workspaceName}</BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem className="min-w-0">
            <BreadcrumbPage className="truncate font-medium">
              {selectionTitle}
            </BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>

      <SubscriberHistory shootingSchedule={shootingSchedule} />

      <Dialog>
        <Tooltip>
          <TooltipTrigger
            render={
              <DialogTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="shrink-0 text-muted-foreground hover:text-foreground"
                    aria-label="ワークスペース設定"
                  >
                    <Settings />
                  </Button>
                }
              />
            }
          />
          <TooltipContent side="bottom">ワークスペース設定</TooltipContent>
        </Tooltip>
        <SettingsDialogContent
          channels={channels}
          onAddChannel={onAddChannel}
          onDeleteChannel={onDeleteChannel}
        />
      </Dialog>
    </header>
  );
}
