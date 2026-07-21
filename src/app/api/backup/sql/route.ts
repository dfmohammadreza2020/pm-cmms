import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json({ error: 'SQL backup requires server with PostgreSQL. Use JSON backup instead.' }, { status: 404 });
}
