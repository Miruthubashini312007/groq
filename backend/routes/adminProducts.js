const express = require('express');
const Product = require('../models/Product');
const router = express.Router();

// For now, we'll allow admin operations without authentication
// In production, you should add proper admin authentication middleware

// GET /api/admin-products - Get all products for admin
router.get('/', async (req, res) => {
  try {
    const products = await Product.find({}).sort({ createdAt: -1 });
    res.json({ products, total: products.length });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ message: 'Failed to fetch products' });
  }
});

// POST /api/admin-products - Create new product
router.post('/', async (req, res) => {
  try {
    console.log('Received product creation request:', req.body);
    const { name, price, stock, category, description, image } = req.body;
    
    // Validate required fields
    if (!name || !price || stock === undefined || !category) {
      console.log('Validation failed - missing fields:', { name, price, stock, category });
      return res.status(400).json({ 
        message: 'Missing required fields: name, price, stock, category' 
      });
    }

    // Check if product already exists
    const existingProduct = await Product.findOne({ 
      name: new RegExp(`^${name.trim()}$`, 'i') 
    });
    
    if (existingProduct) {
      console.log('Product already exists:', name);
      return res.status(400).json({ 
        message: 'Product with this name already exists' 
      });
    }

    const productData = {
      name: name.trim(),
      price: parseFloat(price),
      stock: parseInt(stock),
      category: category.trim(),
      description: description ? description.trim() : '',
      image: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&h=200&fit=crop'
    };
    
    console.log('Creating product with data:', productData);
    const product = new Product(productData);

    const savedProduct = await product.save();
    console.log('Product saved successfully:', savedProduct._id);
    
    res.status(201).json({ 
      message: 'Product created successfully',
      product: savedProduct 
    });
  } catch (error) {
    console.error('Error creating product:', error);
    res.status(400).json({ 
      message: error.message || 'Failed to create product',
      error: error.toString()
    });
  }
});

// PUT /api/admin-products/:id - Update product
router.put('/:id', async (req, res) => {
  try {
    const { name, price, stock, category, description, image } = req.body;
    
    // Validate required fields
    if (!name || !price || stock === undefined || !category) {
      return res.status(400).json({ 
        message: 'Missing required fields: name, price, stock, category' 
      });
    }

    // Check if another product with same name exists
    const existingProduct = await Product.findOne({ 
      name: new RegExp(`^${name.trim()}$`, 'i'),
      _id: { $ne: req.params.id }
    });
    
    if (existingProduct) {
      return res.status(400).json({ 
        message: 'Another product with this name already exists' 
      });
    }

    const updatedProduct = await Product.findByIdAndUpdate(
      req.params.id,
      {
        name: name.trim(),
        price: parseFloat(price),
        stock: parseInt(stock),
        category: category.trim(),
        description: description ? description.trim() : '',
        image: image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=200&h=200&fit=crop'
      },
      { new: true, runValidators: true }
    );

    if (!updatedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ 
      message: 'Product updated successfully',
      product: updatedProduct 
    });
  } catch (error) {
    console.error('Error updating product:', error);
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/admin-products/:id - Delete product
router.delete('/:id', async (req, res) => {
  try {
    const deletedProduct = await Product.findByIdAndDelete(req.params.id);
    
    if (!deletedProduct) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ 
      message: 'Product deleted successfully',
      deletedProduct: deletedProduct.name 
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ message: 'Failed to delete product' });
  }
});

module.exports = router;