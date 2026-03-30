const mongoose = require('mongoose');

const requestSchema = new mongoose.Schema({
  vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  title: { type: String, required: true },
  description: { type: String, required: true },
  category: {
    type: String,
    enum: ['raw_materials', 'packaging', 'equipment', 'logistics', 'food_supplies', 'electronics', 'chemicals', 'other'],
    default: 'other'
  },
  urgency: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
  requestType: { type: String, enum: ['text', 'voice'], default: 'text' },
  voiceUrl: { type: String, default: '' },
  quantity: { type: String, default: '' },
  budget: { type: String, default: '' },
  location: {
    type: { type: String, enum: ['Point'], default: 'Point' },
    coordinates: { type: [Number], default: [0, 0] }
  },
  status: {
    type: String,
    enum: ['pending', 'broadcasted', 'accepted', 'rejected', 'in_progress', 'completed', 'cancelled', 'expired'],
    default: 'pending'
  },
  expiresAt: { type: Date },
  acceptedAt: { type: Date },
  completedAt: { type: Date },
  notifiedSuppliers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  rejectedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  estimatedDelivery: { type: String, default: '' },
  notes: { type: String, default: '' },
  createdAt: { type: Date, default: Date.now }
});

requestSchema.index({ location: '2dsphere' });
requestSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model('Request', requestSchema);
