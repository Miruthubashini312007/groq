const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema({
  code: { 
    type: String, 
    required: true, 
    unique: true,
    uppercase: true,
    trim: true
  },
  discount: { 
    type: Number, 
    required: true,
    min: 0
  },
  type: { 
    type: String, 
    required: true,
    enum: ['Percentage', 'Fixed']
  },
  minOrder: { 
    type: Number, 
    required: true,
    min: 0
  },
  maxDiscount: { 
    type: Number,
    min: 0
  },
  status: { 
    type: String, 
    enum: ['Active', 'Inactive', 'Expired'],
    default: 'Active'
  },
  expiry: { 
    type: Date, 
    required: true
  },
  usageCount: { 
    type: Number, 
    default: 0
  },
  usageLimit: {
    type: Number,
    default: null // null means unlimited
  }
}, { timestamps: true });

// Auto-expire coupons
couponSchema.pre('find', function() {
  this.where({ expiry: { $gte: new Date() } });
});

couponSchema.pre('findOne', function() {
  this.where({ expiry: { $gte: new Date() } });
});

module.exports = mongoose.model('Coupon', couponSchema);