import { NextResponse } from "next/server";

import { fetchChannelSubscriberHistory } from "@/lib/youtube/fetch-channel-subscribers";

export async function GET() {
  try {
    const history = await fetchChannelSubscriberHistory();
    return NextResponse.json(history);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "登録者推移の取得に失敗しました";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
