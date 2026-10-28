import mongoose from 'mongoose';

const DeliveryManSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  phone: { type: String, required: true, trim: true, maxlength: 30 },
  passwordHash: { type: String, required: true, select: false },
  isActive: { type: Boolean, default: true, index: true },
}, { timestamps: true });

export default mongoose.models.DeliveryMan || mongoose.model('DeliveryMan', DeliveryManSchema);
