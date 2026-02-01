const express = require('express');
const Payment = require('../models/Payment');
const Order = require('../models/Order');
const router = express.Router();

// GET /api/payments - Get all payments (admin)
router.get('/', async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    let filter = {};
    
    if (status && status !== 'all') {
      filter.status = status;
    }
    
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const payments = await Payment.find(filter)
      .populate('orderRef', 'orderNumber')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    const total = await Payment.countDocuments(filter);
    
    res.json({
      payments,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / parseInt(limit))
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/payments/stats - Get payment statistics
router.get('/stats', async (req, res) => {
  try {
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    const pendingAmount = await Payment.aggregate([
      { $match: { status: 'pending' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    
    const paymentMethods = await Payment.aggregate([
      { $group: { _id: '$method', count: { $sum: 1 } } }
    ]);
    
    const totalPayments = await Payment.countDocuments();
    const completedPayments = await Payment.countDocuments({ status: 'completed' });
    
    res.json({
      totalRevenue: totalRevenue[0]?.total || 0,
      pendingAmount: pendingAmount[0]?.total || 0,
      successRate: totalPayments > 0 ? Math.round((completedPayments / totalPayments) * 100) : 0,
      paymentMethods: paymentMethods.reduce((acc, method) => {
        acc[method._id] = method.count;
        return acc;
      }, {})
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/payments - Create new payment
router.post('/', async (req, res) => {
  try {
    const { orderId, customer, customerId, amount, method, transactionId } = req.body;
    
    // Check if order exists
    const order = await Order.findOne({ orderNumber: orderId });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    const payment = new Payment({
      orderId,
      orderRef: order._id,
      customer,
      customerId,
      amount,
      method,
      transactionId
    });
    
    const savedPayment = await payment.save();
    res.status(201).json(savedPayment);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT /api/payments/:id/status - Update payment status
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['pending', 'completed', 'failed', 'refunded'].includes(status)) {
      return res.status(400).json({ message: 'Invalid status' });
    }
    
    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    
    res.json({ message: 'Payment status updated successfully', payment });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET /api/payments/:id - Get payment details
router.get('/:id', async (req, res) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('orderRef')
      .populate('customerId', 'name email');
    
    if (!payment) {
      return res.status(404).json({ message: 'Payment not found' });
    }
    
    res.json(payment);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;