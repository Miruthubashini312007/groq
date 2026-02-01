const Product = require('../models/Product');

// Middleware to ensure product visibility rules
const ensureProductVisibility = async (req, res, next) => {
  try {
    // For user-facing routes, only show products with stock > 0
    if (req.baseUrl === '/api/products' && !req.path.startsWith('/admin')) {
      req.productFilter = { stock: { $gt: 0 } };
    }
    next();
  } catch (error) {
    res.status(500).json({ message: 'Error processing request' });
  }
};

// Middleware to log product changes for admin tracking
const logProductChanges = (action) => {
  return (req, res, next) => {
    const originalSend = res.send;
    res.send = function(data) {
      if (res.statusCode >= 200 && res.statusCode < 300) {
        console.log(`[PRODUCT ${action.toUpperCase()}] ${new Date().toISOString()}: ${action} operation completed`);
        if (req.body && req.body.name) {
          console.log(`Product: ${req.body.name} - Category: ${req.body.category || 'N/A'}`);
        }
      }
      originalSend.call(this, data);
    };
    next();
  };
};

// Validate product data
const validateProductData = (req, res, next) => {
  const { name, price, stock, category } = req.body;
  
  if (req.method === 'POST' || req.method === 'PUT') {
    const errors = [];
    
    if (!name || name.trim().length < 2) {
      errors.push('Product name must be at least 2 characters');
    }
    
    if (!price || isNaN(price) || parseFloat(price) <= 0) {
      errors.push('Price must be a positive number');
    }
    
    if (stock === undefined || isNaN(stock) || parseInt(stock) < 0) {
      errors.push('Stock must be a non-negative number');
    }
    
    if (!category || category.trim().length < 2) {
      errors.push('Category must be at least 2 characters');
    }
    
    if (errors.length > 0) {
      return res.status(400).json({ 
        message: 'Validation failed', 
        errors 
      });
    }
  }
  
  next();
};

module.exports = {
  ensureProductVisibility,
  logProductChanges,
  validateProductData
};