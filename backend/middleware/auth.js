const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Admin = require('../models/Admin');

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, JWT_SECRET);
    
    // Check if it's an admin token
    if (decoded.adminId) {
      const admin = await Admin.findById(decoded.adminId);
      if (!admin || !admin.isActive) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
      req.user = { ...admin.toObject(), id: admin._id, adminId: admin._id };
    } else if (decoded.userId) {
      // Regular user token
      const user = await User.findById(decoded.userId);
      if (!user) {
        return res.status(401).json({ message: 'Token is not valid' });
      }
      req.user = { ...user.toObject(), id: user._id };
    } else {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

module.exports = auth;