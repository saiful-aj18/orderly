import mongoose from 'mongoose';

const ReviewSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
  order: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
  // Snapshot so reviews still show a name if the account is edited later.
  customerName: { type: String, trim: true, maxlength: 100, default: '' },
  rating: {
    type: Number,
    required: true,
    min: 1,
    max: 5,
    validate: { validator: Number.isInteger, message: 'Rating must be a whole number from 1 to 5.' },
  },
  comment: { type: String, trim: true, maxlength: 1000, default: '' },
  status: { type: String, enum: ['visible', 'hidden'], default: 'visible', index: true },
  moderatedBy: { type: String, default: '' },
  moderatedAt: { type: Date },
}, { timestamps: true });

// One review per product per order.
ReviewSchema.index({ order: 1, product: 1 }, { unique: true });
ReviewSchema.index({ product: 1, status: 1, createdAt: -1 });

export default mongoose.models.Review || mongoose.model('Review', ReviewSchema);
