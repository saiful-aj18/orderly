/**
 * Facebook Messenger (Meta Graph API) client. Server-side only.
 * Secrets come from environment variables and are never sent to the browser or logged.
 */
import { appSecretProof } from '@/lib/messenger-security.mjs';

const GRAPH_VERSION = () => process.env.FACEBOOK_GRAPH_VERSION?.trim() || 'v25.0';

export function getMessengerConfig() {
  return {
    appSecret: process.env.FACEBOOK_APP_SECRET?.trim() || '',
    pageAccessToken: process.env.FACEBOOK_PAGE_ACCESS_TOKEN?.trim() || '',
    verifyToken: process.env.FACEBOOK_VERIFY_TOKEN?.trim() || '',
    pageId: process.env.FACEBOOK_PAGE_ID?.trim() || '',
  };
}

export function messengerConfigured() {
  const config = getMessengerConfig();
  return Boolean(config.appSecret && config.pageAccessToken && config.verifyToken);
}

async function graph(path, { method = 'GET', body } = {}) {
  const { pageAccessToken, appSecret } = getMessengerConfig();
  if (!pageAccessToken) throw new Error('FACEBOOK_PAGE_ACCESS_TOKEN is not set.');

  const url = new URL(`https://graph.facebook.com/${GRAPH_VERSION()}/${path.replace(/^\//, '')}`);
  if (appSecret) url.searchParams.set('appsecret_proof', appSecretProof(pageAccessToken, appSecret));

  const response = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${pageAccessToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(10000),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.error?.message || `HTTP ${response.status}`;
    const error = new Error(`Meta Graph API: ${detail}`);
    error.status = response.status;
    error.code = data?.error?.code;
    throw error;
  }
  return data;
}

/** Sends one text message (with optional quick replies) inside the 24-hour customer-initiated window. */
export async function sendText(psid, { text, quickReplies }) {
  const message = { text: String(text).slice(0, 2000) };
  if (quickReplies?.length) {
    message.quick_replies = quickReplies.slice(0, 13).map((reply) => ({
      content_type: 'text',
      title: reply.title.slice(0, 20),
      payload: reply.payload,
    }));
  }
  return graph('me/messages', { method: 'POST', body: { recipient: { id: psid }, messaging_type: 'RESPONSE', message } });
}

export async function sendReplies(psid, replies) {
  for (const reply of replies) {
    await sendText(psid, reply); // sequential, so the messages arrive in order
  }
}

/** For the admin "Check connection" button. */
export async function checkPageConnection() {
  const page = await graph('me?fields=id,name');
  let subscribed = null;
  try {
    const { pageId } = getMessengerConfig();
    const subscriptions = await graph(`${pageId || page.id}/subscribed_apps?fields=subscribed_fields`);
    subscribed = (subscriptions.data || []).flatMap((app) => app.subscribed_fields || []);
  } catch {
    subscribed = null; // needs pages_manage_metadata; not fatal
  }
  return { pageId: page.id, pageName: page.name, subscribedFields: subscribed };
}

/** Get Started button, greeting text and a persistent menu on the Page's Messenger. */
export async function applyMessengerProfile(restaurantName) {
  const name = (restaurantName || 'our restaurant').slice(0, 80);
  return graph('me/messenger_profile', {
    method: 'POST',
    body: {
      get_started: { payload: 'GET_STARTED' },
      greeting: [{ locale: 'default', text: `Welcome to ${name}! Tap Get Started to order food.` }],
      persistent_menu: [{
        locale: 'default',
        composer_input_disabled: false,
        call_to_actions: [
          { type: 'postback', title: 'See menu', payload: 'MENU' },
          { type: 'postback', title: 'My cart', payload: 'CART' },
          { type: 'postback', title: 'Talk to a person', payload: 'HUMAN' },
        ],
      }],
    },
  });
}
