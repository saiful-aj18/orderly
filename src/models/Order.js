import mongoose from 'mongoose';

const OrderItemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: false },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  price: { type: Number, required: true, min: 0 },
  quantity: { type: Number, required: true, min: 1, max: 99 },
}, { _id: false });

const OrderSchema = new mongoose.Schema({
  orderNumber: { type: String, unique: true, sparse: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
  customer: {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, required: true, trim: true, maxlength: 500 },
    notes: { type: String, default: '', maxlength: 1000 },
  },
  items: { type: [OrderItemSchema], required: true, validate: { validator: (items) => items.length > 0, message: 'An order must contain at least one item.' } },
  subtotal: { type: Number, min: 0, default: 0 },
  discount: { type: Number, min: 0, default: 0 },
  deliveryFee: { type: Number, min: 0, default: 0 },
  total: { type: Number, required: true, min: 0 },
  source: { type: String, enum: ['website', 'facebook', 'pos', 'phone', 'whatsapp'], default: 'website', index: true },
  orderType: { type: String, enum: ['delivery', 'takeaway', 'dine-in'], default: 'delivery' },
  status: { type: String, enum: ['pending', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'rejected'], default: 'pending', index: true },

  // ---- Payment ----
  paymentMethod: { type: String, enum: ['cod', 'cash', 'sslcommerz', 'card', 'mobile_banking', 'other'], default: 'cod' },
  paymentStatus: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
  transactionId: { type: String, default: '', trim: true, maxlength: 200 },
  // Older gateway sessions for this order (a retry after a failed attempt gets a new transactionId).
  paymentAttempts: { type: [String], default: [] },
  paidAt: { type: Date },
  codCollectedAmount: { type: Number, min: 0 },
  codCollectedAt: { type: Date },

  // ---- Delivery ----
  deliveryManId: { type: mongoose.Schema.Types.ObjectId, ref: 'DeliveryMan', default: null, index: true },
  deliveryStatus: { type: String, enum: ['unassigned', 'assigned', 'picked_up', 'on_the_way', 'delivered', 'failed'], default: 'unassigned' },
  deliveryTimestamps: { assignedAt: Date, pickedUpAt: Date, onTheWayAt: Date, deliveredAt: Date, failedAt: Date },
  deliveryFailureReason: { type: String, default: '', maxlength: 300 },

  // ---- Stock ----
  // Items whose stock was deducted for this order. Cleared when the stock is given back (cancel / reject).
  stockReservations: {
    type: [new mongoose.Schema({
      product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
      quantity: { type: Number, required: true, min: 1 },
    }, { _id: false })],
    default: [],
  },

  // ---- Counter (POS) ----
  cashier: { type: String, default: '', maxlength: 150 },
  tableNumber: { type: String, default: '', maxlength: 20 },
  amountTendered: { type: Number, min: 0 },
  changeDue: { type: Number, min: 0 },

  sourceReference: { type: String, default: '', maxlength: 200 },
  idempotencyKey: { type: String, default: undefined, sparse: true, unique: true },
  statusHistory: [{
    status: String,
    changedAt: { type: Date, default: Date.now },
    changedBy: { type: String, default: 'system' },
    note: { type: String, maxlength: 300 },
  }],
}, { timestamps: true });

OrderSchema.index({ createdAt: -1 });
OrderSchema.index({ source: 1, createdAt: -1 });
OrderSchema.index({ status: 1, createdAt: -1 });
// A gateway transaction reference can belong to only one order (empty values are ignored).
OrderSchema.index(
  { transactionId: 1 },
  { unique: true, partialFilterExpression: { transactionId: { $type: 'string', $gt: '' } } }
);
OrderSchema.index({ paymentAttempts: 1 });

OrderSchema.pre('validate', function addOrderNumber() {
  if (!this.orderNumber && this.isNew) {
    this.orderNumber =
      `ORD-${Date.now().toString(36).toUpperCase()}-${Math.random()
        .toString(36)
        .slice(2, 7)
        .toUpperCase()}`;
  }

  if (
    this.isNew &&
    (!this.statusHistory || this.statusHistory.length === 0)
  ) {
    this.statusHistory = [
      {
        status: this.status || 'pending',
        changedAt: new Date(),
        changedBy: 'system',
      },
    ];
  }
});

export default mongoose.models.Order || mongoose.model('Order', OrderSchema);
