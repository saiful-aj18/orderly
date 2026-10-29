import mongoose from 'mongoose';

// One document (key "main") holding the restaurant's settings.
const SettingsSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true, immutable: true },
  restaurantName: { type: String, trim: true, maxlength: 100 },
  phone: { type: String, trim: true, maxlength: 30 },
  address: { type: String, trim: true, maxlength: 300 },
  deliveryFee: { type: Number, min: 0, max: 10000 },
  freeDeliveryAbove: { type: Number, min: 0, max: 1000000 },
  minimumOrder: { type: Number, min: 0, max: 100000 },
  acceptingOrders: { type: Boolean },
  receiptFooter: { type: String, trim: true, maxlength: 200 },
  orderPolicy: { type: String, trim: true, maxlength: 1000 },
  updatedBy: { type: String, default: '' },
}, { timestamps: true });

export default mongoose.models.Settings || mongoose.model('Settings', SettingsSchema);
