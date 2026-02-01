const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema({
  storeName: {
    type: String,
    required: true,
    default: 'FreshMart'
  },
  storeEmail: {
    type: String,
    required: true,
    default: 'admin@freshmart.com'
  },
  storePhone: {
    type: String,
    required: true,
    default: '+1-234-567-8900'
  },
  storeAddress: {
    type: String,
    required: true,
    default: '123 Main Street, City, State 12345'
  },
  currency: {
    type: String,
    enum: ['INR', 'USD', 'EUR'],
    default: 'INR'
  },
  taxRate: {
    type: Number,
    default: 18,
    min: 0,
    max: 100
  },
  deliveryFee: {
    type: Number,
    default: 50,
    min: 0
  },
  freeDeliveryThreshold: {
    type: Number,
    default: 500,
    min: 0
  },
  orderProcessingTime: {
    type: String,
    default: '2-4'
  },
  maxDeliveryDistance: {
    type: Number,
    default: 25,
    min: 1
  },
  emailNotifications: {
    type: Boolean,
    default: true
  },
  smsNotifications: {
    type: Boolean,
    default: false
  },
  pushNotifications: {
    type: Boolean,
    default: true
  },
  maintenanceMode: {
    type: Boolean,
    default: false
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Settings', settingsSchema);