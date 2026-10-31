import mongoose from 'mongoose';

// One document per Messenger user (PSID, page-scoped ID). Holds the half-finished order.
const CartLineSchema = new mongoose.Schema({
  productId: { type: String, required: true },
  name: { type: String, required: true, maxlength: 150 },
  quantity: { type: Number, required: true, min: 1, max: 99 },
}, { _id: false });

const MessengerConversationSchema = new mongoose.Schema({
  psid: { type: String, required: true, unique: true, maxlength: 64 },
  state: { type: String, enum: ['idle', 'ordering', 'ask_name', 'ask_phone', 'ask_address', 'ask_notes', 'confirm'], default: 'idle' },
  cart: { type: [CartLineSchema], default: [] },
  customer: {
    name: { type: String, default: '', maxlength: 100 },
    phone: { type: String, default: '', maxlength: 30 },
    address: { type: String, default: '', maxlength: 500 },
    notes: { type: String, default: '', maxlength: 300 },
  },
  misses: { type: Number, default: 0 },
  needsHuman: { type: Boolean, default: false, index: true },
  orderSeq: { type: Number, default: 0 },
  shownTotal: { type: Number, default: 0 },
  lastText: { type: String, default: '', maxlength: 300 },
  lastMessageAt: { type: Date, default: Date.now },
  // Optimistic locking: two messages arriving at once cannot overwrite each other.
  version: { type: Number, default: 0 },
}, { timestamps: true });

MessengerConversationSchema.index({ lastMessageAt: -1 });
// Conversations nobody touched for 90 days are deleted (customer privacy).
MessengerConversationSchema.index({ lastMessageAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export default mongoose.models.MessengerConversation || mongoose.model('MessengerConversation', MessengerConversationSchema);
