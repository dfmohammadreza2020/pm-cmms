export const dynamic = "force-dynamic";

export async function GET() {
  // Health check - works with or without database
  try {
    if (process.env.DATABASE_URL) {
      const { db } = await import("@/db");
      const { sql } = await import("drizzle-orm");
      await db.execute(sql`select 1`);
      return Response.json({ ok: true, db: true });
    }
    return Response.json({ ok: true, db: false, mode: 'standalone' });
  } catch {
    return Response.json({ ok: true, db: false, mode: 'standalone' });
  }
}
