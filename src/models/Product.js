/**
 * New: discountPercent (0-90). `price` stays the ORIGINAL price.
 * New: trackStock + stock. When trackStock is true the item sells out at stock 0.
 * New: index for the public menu query.
 */
import mongoose from 'mongoose';

const ProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, trim: true },
    description: { type: String, default: '', maxlength: 500 },
    price: { type: Number, required: true, min: 0 },

    // Percentage off the original price. 0 = no discount.
    discountPercent: { type: Number, default: 0, min: 0, max: 90 },

    category: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    imagePublicId: { type: String, default: '' },
    isAvailable: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },

    // Stock control. Off by default, so existing products keep working unchanged.
    trackStock: { type: Boolean, default: false },
    stock: {
      type: Number,
      default: 0,
      min: 0,
      validate: { validator: Number.isInteger, message: 'Stock must be a whole number.' },
    },
  },
  { timestamps: true }
);

ProductSchema.index({ createdAt: -1 });

export default mongoose.models.Product ||
  mongoose.model('Product', ProductSchema);
