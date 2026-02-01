const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const adminAuth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check if it's an admin token (has adminId)
    if (decoded.adminId) {
      const admin = await Admin.findById(decoded.adminId);
      
      if (!admin) {
        return res.status(401).json({ message: 'Admin not found, token invalid' });
      }

      if (!admin.isActive) {
        return res.status(403).json({ message: 'Admin account is deactivated' });
      }

      req.user = {
        adminId: admin._id,
        id: admin._id,
        role: admin.role,
        permissions: admin.permissions,
        isAdmin: true
      };
    } else {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    next();
  } catch (error) {
    console.error('Admin auth error:', error);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

// Middleware to check specific permissions
const requirePermission = (permission) => {
  return (req, res, next) => {
    if (!req.user || !req.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    if (!req.user.permissions.includes(permission)) {
      return res.status(403).json({ 
        message: `Access denied. ${permission} permission required.` 
      });
    }

    next();
  };
};

// Middleware to check admin role
const requireRole = (role) => {
  return (req, res, next) => {
    if (!req.user || !req.user.isAdmin) {
      return res.status(403).json({ message: 'Access denied. Admin privileges required.' });
    }

    if (req.user.role !== role && req.user.role !== 'super_admin') {
      return res.status(403).json({ 
        message: `Access denied. ${role} role required.` 
      });
    }

    next();
  };
};

module.exports = {
  adminAuth,
  requirePermission,
  requireRole
};