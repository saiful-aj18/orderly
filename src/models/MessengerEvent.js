import mongoose from 'mongoose';

// Remembers which webhook events were already handled, so Meta's retries never repeat an action.
const MessengerEventSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true, maxlength: 300 },
  createdAt: { type: Date, default: Date.now, expires: 7 * 24 * 60 * 60 },
});

export default mongoose.models.MessengerEvent || mongoose.model('MessengerEvent', MessengerEventSchema);
