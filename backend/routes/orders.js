const express = require('express');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const auth = require('../middleware/auth');
const router = express.Router();

// Create order
router.post('/create', auth, async (req, res) => {
  try {
    const { shippingAddress, paymentMethod, deliverySlot, cartItems } = req.body;
    console.log('Creating order for user:', req.user.id);
    console.log('Order data:', { shippingAddress, paymentMethod, deliverySlot, cartItems });
    
    // Validate required fields
    if (!shippingAddress || !shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.address) {
      console.log('Missing required shipping address fields');
      return res.status(400).json({ message: 'Missing required shipping address fields' });
    }
    
    let orderItems = [];
    
    // If cartItems are provided in request, use them directly
    if (cartItems && cartItems.length > 0) {
      console.log('Using cart items from request');
      orderItems = cartItems.map(item => ({
        product: item.id || item._id,
        name: item.name || item.title,
        price: item.price,
        quantity: item.quantity,
        image: item.image
      }));
    } else {
      // Fallback to database cart
      console.log('Falling back to database cart');
      const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');
      console.log('Found cart:', cart);

      if (!cart || cart.items.length === 0) {
        console.log('Cart is empty or not found');
        return res.status(400).json({ message: 'Cart is empty' });
      }

      orderItems = cart.items.map(item => {
        if (!item.product) {
          throw new Error('Product not found in cart item');
        }
        return {
          product: item.product._id,
          name: item.product.name,
          price: item.product.price,
          quantity: item.quantity,
          image: item.product.image
        };
      });
    }

    if (orderItems.length === 0) {
      console.log('No items to order');
      return res.status(400).json({ message: 'Cart is empty' });
    }

    const totalAmount = orderItems.reduce((total, item) => total + (item.price * item.quantity), 0);
    console.log('Order items:', orderItems);
    console.log('Total amount:', totalAmount);

    const order = new Order({
      user: req.user.id,
      items: orderItems,
      totalAmount,
      deliveryAddress: shippingAddress,
      paymentMethod,
      deliverySlot: deliverySlot || 'morning'
    });

    console.log('Saving order:', order);
    await order.save();
    console.log('Order saved successfully');
    
    // Clear cart only if it exists
    const existingCart = await Cart.findOne({ user: req.user.id });
    if (existingCart) {
      await Cart.findOneAndDelete({ user: req.user.id });
      console.log('Cart cleared');
    }

    res.status(201).json(order);
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ message: error.message, stack: error.stack });
  }
});

// Debug route to check all orders
router.get('/debug', async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 }).limit(10);
    res.json({ count: orders.length, orders });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user orders
router.get('/', auth, async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user.id }).sort({ createdAt: -1 });
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get order by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const order = await Order.findOne({ _id: req.params.id, user: req.user.id });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update order status (admin only)
router.put('/:id/status', auth, async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;