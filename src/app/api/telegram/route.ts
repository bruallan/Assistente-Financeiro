import { NextRequest, NextResponse } from 'next/server';
import { handleUpdate } from '@/lib/bot';

export async function POST(req: NextRequest) {
  try {
    const update = await req.json();
    await handleUpdate(update);
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}

export async function GET() {
    return NextResponse.json({ status: "Bot is active" });
}
