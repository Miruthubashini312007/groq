const express = require('express');
const Coupon = require('../models/Coupon');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/coupons - Get all active coupons (public)
router.get('/', async (req, res) => {
  try {
    const coupons = await Coupon.find({ 
      status: 'Active',
      expiry: { $gte: new Date() }
    }).sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/coupons/admin - Get all coupons (admin only)
router.get('/admin', auth, async (req, res) => {
  try {
    const coupons = await Coupon.find().sort({ createdAt: -1 });
    res.json(coupons);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/coupons - Create coupon (admin only)
router.post('/', auth, async (req, res) => {
  try {
    const coupon = new Coupon(req.body);
    const savedCoupon = await coupon.save();
    res.status(201).json(savedCoupon);
  } catch (error) {
    if (error.code === 11000) {
      res.status(400).json({ message: 'Coupon code already exists' });
    } else {
      res.status(400).json({ message: error.message });
    }
  }
});

// PUT /api/coupons/:id - Update coupon (admin only)
router.put('/:id', auth, async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    res.json(coupon);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/coupons/:id - Delete coupon (admin only)
router.delete('/:id', auth, async (req, res) => {
  try {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) return res.status(404).json({ message: 'Coupon not found' });
    res.json({ message: 'Coupon deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/coupons/validate - Validate coupon code
router.post('/validate', async (req, res) => {
  try {
    const { code, orderAmount } = req.body;
    const coupon = await Coupon.findOne({ 
      code: code.toUpperCase(),
      status: 'Active',
      expiry: { $gte: new Date() }
    });

    if (!coupon) {
      return res.status(404).json({ message: 'Invalid or expired coupon code' });
    }

    if (orderAmount < coupon.minOrder) {
      return res.status(400).json({ 
        message: `Minimum order amount of ₹${coupon.minOrder} required` 
      });
    }

    let discountAmount = 0;
    if (coupon.type === 'Percentage') {
      discountAmount = (orderAmount * coupon.discount) / 100;
      if (coupon.maxDiscount) {
        discountAmount = Math.min(discountAmount, coupon.maxDiscount);
      }
    } else {
      discountAmount = coupon.discount;
    }

    res.json({
      valid: true,
      coupon: {
        code: coupon.code,
        discount: coupon.discount,
        type: coupon.type,
        discountAmount: Math.round(discountAmount)
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;