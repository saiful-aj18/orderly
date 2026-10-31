import { NextResponse } from 'next/server';
import { getMessengerConfig } from '@/lib/messenger';
import { safeEqual, verifySignature } from '@/lib/messenger-security.mjs';
import { handleMessagingEvent } from '@/lib/messenger-handler';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const MAX_BODY_BYTES = 1_000_000;

// Meta calls this once when you press "Verify and save" in the App Dashboard.
export async function GET(request) {
  const { verifyToken } = getMessengerConfig();
  if (!verifyToken) return new NextResponse('Webhook is not configured.', { status: 503 });

  const params = new URL(request.url).searchParams;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge');

  if (mode === 'subscribe' && token && challenge && safeEqual(token, verifyToken)) {
    return new NextResponse(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
  }
  return new NextResponse('Forbidden', { status: 403 });
}

// Meta sends every Messenger event here, signed with the App Secret.
export async function POST(request) {
  const { appSecret, pageId } = getMessengerConfig();
  if (!appSecret) return new NextResponse('Webhook is not configured.', { status: 503 });

  // The signature is calculated over the RAW body, so read the text before parsing.
  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return new NextResponse('Payload too large', { status: 413 });

  if (!verifySignature(raw, request.headers.get('x-hub-signature-256'), appSecret)) {
    return new NextResponse('Invalid signature', { status: 401 });
  }

  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    return new NextResponse('Bad request', { status: 400 });
  }
  if (body?.object !== 'page' || !Array.isArray(body.entry)) {
    return new NextResponse('Not found', { status: 404 });
  }

  let failed = false;
  for (const entry of body.entry) {
    // If a Page ID is configured, ignore events for any other Page.
    if (pageId && String(entry?.id) !== pageId) continue;

    for (const event of Array.isArray(entry?.messaging) ? entry.messaging : []) {
      try {
        await handleMessagingEvent(event);
      } catch (error) {
        failed = true;
        console.error('Messenger event failed:', error.message);
      }
    }
  }

  // Non-200 makes Meta retry the delivery; handled events are skipped as duplicates on the retry.
  return failed ? new NextResponse('Temporary error', { status: 500 }) : new NextResponse('EVENT_RECEIVED', { status: 200 });
}
