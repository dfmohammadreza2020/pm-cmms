import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') || 'schema';

  // Only works when DATABASE_URL is set and pg_dump is available
  if (!process.env.DATABASE_URL) {
    return NextResponse.json({ error: 'Database not configured. Use JSON backup instead.' }, { status: 404 });
  }

  try {
    const { execSync } = await import('child_process');
    const dbUrl = process.env.DATABASE_URL;
    const args = ['pg_dump', dbUrl, '--no-owner', '--no-privileges'];
    if (type === 'schema') args.push('--schema-only');

    const output = execSync(args.join(' '), {
      maxBuffer: 50 * 1024 * 1024,
      encoding: 'utf-8',
    });

    const date = new Date().toISOString().split('T')[0];
    return new NextResponse(output, {
      headers: {
        'Content-Type': 'application/sql; charset=utf-8',
        'Content-Disposition': `attachment; filename="cmms_${type}_${date}.sql"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: 'pg_dump not available. Use JSON backup instead.' }, { status: 500 });
  }
}
