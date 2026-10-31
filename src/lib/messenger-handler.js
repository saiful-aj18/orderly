/**
 * Processes ONE Messenger webhook event end to end:
 * de-duplicate -> load conversation + menu -> run the bot -> (create order after CONFIRM) -> save -> reply.
 */
import { connectDB } from '@/lib/mongodb';
import Product from '@/models/Product';
import MessengerConversation from '@/models/MessengerConversation';
import MessengerEvent from '@/models/MessengerEvent';
import { getFinalPrice } from '@/lib/pricing';
import { getSettings } from '@/lib/settings';
import { sendReplies } from '@/lib/messenger';
import { createMessengerOrder } from '@/lib/messenger-order';
import { applyOrderResult, newConversation, step } from '@/lib/messenger-bot.mjs';

const PSID_PATTERN = /^[A-Za-z0-9_-]{5,64}$/;

/** Turns a webhook "messaging" item into the bot's input, or null when there is nothing to do. */
export function toBotInput(event) {
  if (event.message?.is_echo) return null; // our own / the page admin's outgoing message
  if (event.postback) {
    return { kind: 'postback', payload: String(event.postback.payload || '').slice(0, 50), text: String(event.postback.title || '').slice(0, 300) };
  }
  const message = event.message;
  if (!message) return null; // delivery / read receipts, reactions, etc.
  if (typeof message.text === 'string' && message.text.trim()) {
    return { kind: 'text', text: message.text.slice(0, 1000), payload: message.quick_reply?.payload ? String(message.quick_reply.payload).slice(0, 50) : null };
  }
  if (Array.isArray(message.attachments) && message.attachments.length) return { kind: 'attachment', text: '', payload: null };
  return { kind: 'unsupported', text: '', payload: null };
}

function eventKey(event, input) {
  if (event.message?.mid) return `m:${event.message.mid}`;
  return `p:${event.sender.id}:${event.timestamp || 0}:${input.payload || ''}`;
}

function toPlain(doc) {
  return {
    psid: doc.psid,
    state: doc.state,
    cart: (doc.cart || []).map((line) => ({ productId: String(line.productId), name: line.name, quantity: line.quantity })),
    customer: { name: doc.customer?.name || '', phone: doc.customer?.phone || '', address: doc.customer?.address || '', notes: doc.customer?.notes || '' },
    misses: doc.misses || 0,
    needsHuman: Boolean(doc.needsHuman),
    orderSeq: doc.orderSeq || 0,
    shownTotal: doc.shownTotal || 0,
    lastMessageAt: doc.lastMessageAt || null,
    lastText: doc.lastText || '',
  };
}

async function loadMenu() {
  const docs = await Product.find({}).select('name price discountPercent category isAvailable trackStock stock').lean();
  return docs.map((product) => ({
    id: String(product._id),
    name: product.name,
    price: getFinalPrice(product),
    category: product.category,
    available: product.isAvailable !== false && (!product.trackStock || Number(product.stock) > 0),
  }));
}

function fieldsToSave(conv) {
  return {
    state: conv.state,
    cart: conv.cart,
    customer: conv.customer,
    misses: conv.misses,
    needsHuman: conv.needsHuman,
    orderSeq: conv.orderSeq,
    shownTotal: conv.shownTotal,
    lastText: conv.lastText,
    lastMessageAt: conv.lastMessageAt,
  };
}

/** @returns {Promise<'handled'|'ignored'|'duplicate'>} Throws only for failures that Meta should retry. */
export async function handleMessagingEvent(event) {
  const psid = event?.sender?.id;
  if (typeof psid !== 'string' || !PSID_PATTERN.test(psid)) return 'ignored';

  const input = toBotInput(event);
  if (!input) return 'ignored';

  await connectDB();

  // 1) Already handled? (Meta retries deliveries, and can deliver the same event twice.)
  const key = eventKey(event, input);
  try {
    await MessengerEvent.create({ key });
  } catch (error) {
    if (error?.code === 11000) return 'duplicate';
    throw error;
  }

  try {
    const [products, settings] = await Promise.all([loadMenu(), getSettings()]);
    const ctx = { products, settings, now: new Date() };

    let replies = [];
    // 2) Retry a few times if another message from the same person changed the conversation meanwhile.
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const doc = await MessengerConversation.findOne({ psid }).lean();
      const before = doc ? toPlain(doc) : newConversation(psid);

      let outcome = step(before, input, ctx);
      if (outcome.action?.type === 'create_order') {
        const created = await createMessengerOrder(outcome.conversation, settings);
        outcome = applyOrderResult(outcome.conversation, created, ctx);
      }

      let saved;
      if (doc) {
        const update = await MessengerConversation.updateOne(
          { psid, version: doc.version || 0 },
          { $set: fieldsToSave(outcome.conversation), $inc: { version: 1 } }
        );
        saved = update.modifiedCount === 1;
      } else {
        try {
          await MessengerConversation.create({ ...fieldsToSave(outcome.conversation), psid, version: 1 });
          saved = true;
        } catch (error) {
          if (error?.code !== 11000) throw error;
          saved = false;
        }
      }

      if (saved) {
        replies = outcome.replies;
        break;
      }
      if (attempt === 3) throw new Error('Conversation was busy; please retry.');
    }

    // 3) Reply last, so the saved state is correct even if sending fails.
    if (replies.length) {
      try {
        await sendReplies(psid, replies);
      } catch (error) {
        console.error('Messenger reply failed:', error.message);
      }
    }
    return 'handled';
  } catch (error) {
    // Forget the event so Meta's retry is processed instead of being skipped as a duplicate.
    await MessengerEvent.deleteOne({ key }).catch(() => {});
    throw error;
  }
}
