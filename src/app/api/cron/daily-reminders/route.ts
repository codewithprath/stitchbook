import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import * as webpush from "web-push";
import { addDaysISO, getTodayIST } from "@/features/calendar/utils";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY;
  const vapidSubject =
    process.env.VAPID_SUBJECT || "mailto:owner@stitchbook.app";

  if (!supabaseUrl || !serviceRoleKey || !vapidPublic || !vapidPrivate) {
    return NextResponse.json(
      { ok: false, error: "Push/Supabase environment variables missing" },
      { status: 500 }
    );
  }

  webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const tomorrowIso = addDaysISO(getTodayIST(), 1);

  const [{ count }, { data: subs }] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("delivery_date", tomorrowIso)
      .neq("status", "delivered"),
    supabase.from("push_subscriptions").select("endpoint, p256dh, auth"),
  ]);

  const deliveriesCount = count ?? 0;
  if (deliveriesCount === 0 || !subs || subs.length === 0) {
    return NextResponse.json({
      ok: true,
      tomorrowIso,
      deliveriesCount,
      sent: 0,
    });
  }

  const label =
    deliveriesCount === 1
      ? "1 delivery tomorrow"
      : `${deliveriesCount} deliveries tomorrow`;

  const payload = JSON.stringify({
    title: "StitchBook Evening Reminder",
    body: label,
    url: "/calendar",
  });

  const results = await Promise.allSettled(
    subs.map((sub) =>
      webpush.sendNotification(
        {
          endpoint: sub.endpoint as string,
          keys: {
            p256dh: sub.p256dh as string,
            auth: sub.auth as string,
          },
        },
        payload
      )
    )
  );

  // Clean up expired/gone subscriptions (410 / 404)
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status === "rejected") {
      const err = r.reason as { statusCode?: number };
      if (err?.statusCode === 410 || err?.statusCode === 404) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", subs[i].endpoint);
      }
    }
  }

  const sent = results.filter((r) => r.status === "fulfilled").length;
  return NextResponse.json({ ok: true, tomorrowIso, deliveriesCount, sent });
}

