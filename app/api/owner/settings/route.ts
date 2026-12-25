import { NextResponse } from "next/server";
import { isOwner, ownerConfigured } from "@/lib/owner-auth";
import { ConfigError, getStore } from "@/lib/store";
import type { OwnerSettingsResult } from "@/lib/types";

export const dynamic = "force-dynamic";

async function guard() {
  if (!ownerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "owner_not_configured", message: "Set OWNER_PASSCODE on the server." },
      { status: 503 },
    );
  }
  if (!(await isOwner())) {
    return NextResponse.json({ ok: false, error: "owner_auth_required" }, { status: 401 });
  }
  return null;
}

function handleError(error: unknown): NextResponse {
  if (error instanceof ConfigError) {
    return NextResponse.json(
      { ok: false, error: "not_configured", message: error.message },
      { status: 503 },
    );
  }
  console.error("Owner settings failed:", error);
  return NextResponse.json({ ok: false, error: "server_error" }, { status: 500 });
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;

  try {
    const store = await getStore();
    const settings = await store.ownerGetSettings();
    return NextResponse.json({ ok: true, settings }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error);
  }
}

function optionalTime(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 5) : null;
}

function validDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export async function POST(request: Request) {
  const denied = await guard();
  if (denied) return denied;

  let body: Record<string, unknown> = {};
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    body = {};
  }

  try {
    const store = await getStore();
    let result: OwnerSettingsResult;

    if (body.action === "set_hours") {
      const day = Number(body.day_of_week);
      const closed = body.is_closed === true;
      if (!Number.isInteger(day) || day < 0 || day > 6) {
        return NextResponse.json({ ok: false, reason: "invalid_day" }, { status: 400 });
      }
      result = await store.ownerSetHours(
        day,
        closed,
        optionalTime(body.open_time),
        optionalTime(body.close_time),
      );
    } else if (body.action === "set_holiday") {
      if (!validDate(body.date)) {
        return NextResponse.json({ ok: false, reason: "invalid_date" }, { status: 400 });
      }
      const closed = body.is_closed !== false;
      const label = typeof body.label === "string" ? body.label.trim().slice(0, 80) : "";
      result = await store.ownerSetHoliday(
        body.date,
        label || "Holiday",
        closed,
        optionalTime(body.open_time),
        optionalTime(body.close_time),
      );
    } else if (body.action === "delete_holiday") {
      if (!validDate(body.date)) {
        return NextResponse.json({ ok: false, reason: "invalid_date" }, { status: 400 });
      }
      result = await store.ownerDeleteHoliday(body.date);
    } else {
      return NextResponse.json({ ok: false, reason: "unknown_action" }, { status: 400 });
    }

    return NextResponse.json(result, {
      status: result.ok ? 200 : 400,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return handleError(error);
  }
}
