import { neon } from "@neondatabase/serverless";
import { NextResponse } from "next/server";
import { istDate, userDayKey } from "@/lib/card";
import { isOwner, ownerConfigured } from "@/lib/owner-auth";
import { isTestMode } from "@/lib/store";

export const dynamic = "force-dynamic";

type Row = Record<string, unknown>;

function iso(value: unknown): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

async function rows(
  sql: { query: (query: string) => Promise<unknown> },
  query: string,
): Promise<Row[]> {
  const result = await sql.query(query);
  if (Array.isArray(result)) return result as Row[];
  const withRows = result as { rows?: Row[] };
  return withRows.rows ?? [];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : value === null || value === undefined ? "" : String(value);
}

/**
 * Owner-only view of everything kept in Neon for the stamp card:
 * signed-in customers (Neon Auth), stamp records, redeemed codes and shop settings.
 * The QR secret never leaves the server.
 */
export async function GET() {
  if (!ownerConfigured()) {
    return NextResponse.json(
      { ok: false, error: "owner_not_configured", message: "Set OWNER_PASSCODE on the server." },
      { status: 503 },
    );
  }
  if (!(await isOwner())) {
    return NextResponse.json({ ok: false, error: "owner_auth_required" }, { status: 401 });
  }
  if (isTestMode()) {
    return NextResponse.json(
      { ok: false, error: "test_mode", message: "Neon data is not available in test mode." },
      { status: 400 },
    );
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    return NextResponse.json(
      { ok: false, error: "not_configured", message: "DATABASE_URL is not set." },
      { status: 503 },
    );
  }

  try {
    const sql = neon(url);
    const [userRows, sessionRows, stampRows, redeemedRows, hourRows, holidayRows, settingRows] =
      await Promise.all([
        rows(
          sql,
          `select id::text as id, name, email, "createdAt" as created_at, "updatedAt" as updated_at
           from neon_auth.user
           order by "createdAt" desc`,
        ),
        rows(
          sql,
          `select "userId"::text as user_id, count(*)::int as sessions,
                  max("createdAt") as last_sign_in
           from neon_auth.session
           group by "userId"`,
        ),
        rows(
          sql,
          `select user_key, to_char(last_stamp_date, 'YYYY-MM-DD') as last_stamp_date
           from public.stamp_days
           order by last_stamp_date desc, user_key`,
        ),
        rows(
          sql,
          `select code_hash, redeemed_at
           from public.redeemed_codes
           order by redeemed_at desc`,
        ),
        rows(
          sql,
          `select day_of_week, is_closed,
                  to_char(open_time, 'HH24:MI') as open_time,
                  to_char(close_time, 'HH24:MI') as close_time
           from public.business_hours
           order by day_of_week`,
        ),
        rows(
          sql,
          `select to_char(holiday_date, 'YYYY-MM-DD') as holiday_date, label, is_closed,
                  case when open_time is null then null else to_char(open_time, 'HH24:MI') end as open_time,
                  case when close_time is null then null else to_char(close_time, 'HH24:MI') end as close_time
           from public.holidays
           order by holiday_date`,
        ),
        rows(
          sql,
          `select card_size, updated_at,
                  (qr_secret is not null and length(qr_secret) > 0) as qr_secret_set
           from public.stamp_settings
           where id = 1`,
        ),
      ]);

    const setting = settingRows[0] ?? {};
    const secretRows = await rows(sql, `select qr_secret from public.stamp_settings where id = 1`);
    const secret = text(secretRows[0]?.qr_secret);

    const sessionByUser = new Map<string, { sessions: number; last_sign_in: string | null }>();
    for (const row of sessionRows) {
      sessionByUser.set(text(row.user_id), {
        sessions: Number(row.sessions) || 0,
        last_sign_in: iso(row.last_sign_in),
      });
    }

    const lastStampByKey = new Map<string, string>();
    for (const row of stampRows) {
      lastStampByKey.set(text(row.user_key), text(row.last_stamp_date));
    }

    const users = userRows.map((row) => {
      const id = text(row.id);
      const key = secret ? userDayKey(secret, id) : "";
      const session = sessionByUser.get(id);
      return {
        id,
        name: text(row.name) || text(row.email).split("@")[0] || "Guest",
        email: text(row.email),
        created_at: iso(row.created_at),
        last_sign_in: session?.last_sign_in ?? null,
        sessions: session?.sessions ?? 0,
        user_key: key,
        last_stamp_date: key ? lastStampByKey.get(key) ?? null : null,
      };
    });

    const userByKey = new Map(users.map((user) => [user.user_key, user]));
    const stampDays = stampRows.map((row) => {
      const key = text(row.user_key);
      const user = userByKey.get(key);
      return {
        user_key: key,
        last_stamp_date: text(row.last_stamp_date),
        name: user?.name ?? null,
        email: user?.email ?? null,
      };
    });

    const today = istDate(new Date());

    return NextResponse.json(
      {
        ok: true,
        generated_at: new Date().toISOString(),
        summary: {
          customers: users.length,
          stamped_customers: stampDays.length,
          stamped_today: stampDays.filter((row) => row.last_stamp_date === today).length,
          redemptions: redeemedRows.length,
          holidays: holidayRows.length,
        },
        settings: {
          card_size: Number(setting.card_size) || 9,
          qr_secret_set: Boolean(setting.qr_secret_set),
          updated_at: iso(setting.updated_at),
        },
        users,
        stamp_days: stampDays,
        redeemed_codes: redeemedRows.map((row) => ({
          code_hash: text(row.code_hash),
          redeemed_at: iso(row.redeemed_at),
        })),
        business_hours: hourRows.map((row) => ({
          day_of_week: Number(row.day_of_week),
          is_closed: Boolean(row.is_closed),
          open_time: text(row.open_time),
          close_time: text(row.close_time),
        })),
        holidays: holidayRows.map((row) => ({
          holiday_date: text(row.holiday_date),
          label: text(row.label),
          is_closed: Boolean(row.is_closed),
          open_time: row.open_time ? text(row.open_time) : null,
          close_time: row.close_time ? text(row.close_time) : null,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Neon data view failed:", error);
    return NextResponse.json(
      { ok: false, error: "server_error", message: "Could not read the data from Neon." },
      { status: 500 },
    );
  }
}
