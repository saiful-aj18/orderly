import mongoose from 'mongoose';

const AddressSchema = new mongoose.Schema({
  label: { type: String, trim: true, maxlength: 40, default: 'Home' },
  address: { type: String, trim: true, required: true, maxlength: 500 },
  isDefault: { type: Boolean, default: false },
}, { _id: true });

const CustomerSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254, index: true },
  phone: { type: String, trim: true, maxlength: 30, default: '' },
  passwordHash: { type: String, required: true, select: false },
  addresses: { type: [AddressSchema], default: [] },
  role: { type: String, enum: ['customer'], default: 'customer', immutable: true },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

export default mongoose.models.Customer || mongoose.model('Customer', CustomerSchema);
