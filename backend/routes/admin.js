const express = require('express');
const Product = require('../models/Product');
const Blog = require('../models/Blog');
const Order = require('../models/Order');
const User = require('../models/User');
const { logProductChanges, validateProductData } = require('../middleware/productSync');
const router = express.Router();

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const totalCustomers = await User.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'pending' });
    
    const revenueResult = await Order.aggregate([
      { $match: { status: { $ne: 'cancelled' } } },
      { $group: { _id: null, total: { $sum: '$totalAmount' } } }
    ]);
    const totalRevenue = revenueResult[0]?.total || 0;
    
    const stats = {
      totalOrders,
      totalRevenue,
      totalCustomers,
      pendingOrders
    };
    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/admin/orders
router.get('/orders', async (req, res) => {
  try {
    const { limit = 10, page = 1 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const orders = await Order.find()
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));
    
    res.json(orders);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/admin/orders/:id - Get specific order details
router.get('/orders/:id', async (req, res) => {
  try {
    const order = await Order.findById(req.params.id)
      .populate('user', 'name email phone')
      .populate('items.product', 'name category');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json(order);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/admin/orders/:id
router.put('/orders/:id', async (req, res) => {
  try {
    const { status } = req.body;
    const order = await Order.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    ).populate('userId', 'name email');
    
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }
    
    res.json({ message: 'Order status updated successfully', order });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/admin/customers
router.get('/customers', async (req, res) => {
  try {
    // Mock customers data - replace with actual database queries
    const customers = [
      {
        id: '1',
        name: 'John Doe',
        email: 'john@example.com',
        totalOrders: 5,
        totalSpent: 299.95
      }
    ];
    res.json(customers);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Product Management Routes
// GET /api/admin/products - Get all products for admin with enhanced filtering
router.get('/products', async (req, res) => {
  try {
    const { category, search, page, limit } = req.query;
    let filter = {};
    
    if (category) {
      filter.category = new RegExp(category, 'i');
    }
    
    if (search) {
      filter.$or = [
        { name: new RegExp(search, 'i') },
        { description: new RegExp(search, 'i') }
      ];
    }
    
    const pageNum = parseInt(page) || 1;
    const limitNum = parseInt(limit) || 50;
    const skip = (pageNum - 1) * limitNum;
    
    const products = await Product.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum);
      
    const total = await Product.countDocuments(filter);
    const categories = await Product.distinct('category');
    
    res.json({
      products,
      categories,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/admin/products - Add new product (immediately visible to users)
router.post('/products', validateProductData, logProductChanges('create'), async (req, res) => {
  try {
    // Validate required fields
    const { name, price, stock, category, image } = req.body;
    if (!name || !price || stock === undefined || !category || !image) {
      return res.status(400).json({ 
        message: 'Missing required fields: name, price, stock, category, image' 
      });
    }
    
    // Check if product with same name already exists
    const existingProduct = await Product.findOne({ name: new RegExp(`^${name}$`, 'i') });
    if (existingProduct) {
      return res.status(400).json({ message: 'Product with this name already exists' });
    }
    
    const product = new Product({
      ...req.body,
      price: parseFloat(price),
      stock: parseInt(stock)
    });
    
    const savedProduct = await product.save();
    res.status(201).json({
      message: 'Product added successfully and is now visible to customers',
      product: savedProduct
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT /api/admin/products/:id - Update product (changes reflect immediately for users)
router.put('/products/:id', validateProductData, logProductChanges('update'), async (req, res) => {
  try {
    const { name, price, stock } = req.body;
    
    // Validate required fields
    if (!name || !price || stock === undefined) {
      return res.status(400).json({ 
        message: 'Missing required fields: name, price, stock' 
      });
    }
    
    // Check if another product with same name exists (excluding current product)
    if (name) {
      const existingProduct = await Product.findOne({ 
        name: new RegExp(`^${name}$`, 'i'),
        _id: { $ne: req.params.id }
      });
      if (existingProduct) {
        return res.status(400).json({ message: 'Product with this name already exists' });
      }
    }
    
    const updateData = {
      ...req.body,
      price: parseFloat(price),
      stock: parseInt(stock)
    };
    
    const product = await Product.findByIdAndUpdate(
      req.params.id, 
      updateData, 
      { new: true, runValidators: true }
    );
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    res.json({
      message: 'Product updated successfully. Changes are now live for customers.',
      product
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/admin/products/:id - Delete product (removes from user view immediately)
router.delete('/products/:id', logProductChanges('delete'), async (req, res) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    res.json({ 
      message: 'Product deleted successfully and removed from customer view',
      deletedProduct: product.name
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET /api/admin/products/categories - Get all categories for admin dropdown
router.get('/products/categories', async (req, res) => {
  try {
    const categories = await Product.distinct('category');
    res.json({ categories });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/admin/products/:id/stock - Quick stock update
router.put('/products/:id/stock', async (req, res) => {
  try {
    const { stock } = req.body;
    if (stock === undefined || stock < 0) {
      return res.status(400).json({ message: 'Valid stock quantity required' });
    }
    
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { stock: parseInt(stock) },
      { new: true }
    );
    
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    const visibility = stock > 0 ? 'visible to customers' : 'hidden from customers (out of stock)';
    res.json({
      message: `Stock updated successfully. Product is now ${visibility}.`,
      product
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Blog Management Routes
// GET /api/admin/blogs - Get all blogs for admin
router.get('/blogs', async (req, res) => {
  try {
    const blogs = await Blog.find().sort({ createdAt: -1 });
    res.json(blogs);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/admin/blogs - Create new blog
router.post('/blogs', async (req, res) => {
  try {
    const blog = new Blog(req.body);
    const savedBlog = await blog.save();
    res.status(201).json(savedBlog);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT /api/admin/blogs/:id - Update blog
router.put('/blogs/:id', async (req, res) => {
  try {
    const blog = await Blog.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }
    res.json(blog);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/admin/blogs/:id - Delete blog
router.delete('/blogs/:id', async (req, res) => {
  try {
    const blog = await Blog.findByIdAndDelete(req.params.id);
    if (!blog) {
      return res.status(404).json({ message: 'Blog not found' });
    }
    res.json({ message: 'Blog deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;