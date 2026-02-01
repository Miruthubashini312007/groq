const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const auth = require('../middleware/auth');

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Rate limiting for admin login
const adminLoginAttempts = new Map();
const MAX_ATTEMPTS = 5;
const LOCKOUT_TIME = 15 * 60 * 1000; // 15 minutes

const adminRateLimiter = (req, res, next) => {
  const ip = req.ip;
  const now = Date.now();
  const attempts = adminLoginAttempts.get(ip) || { count: 0, lastAttempt: 0 };
  
  if (attempts.count >= MAX_ATTEMPTS && now - attempts.lastAttempt < LOCKOUT_TIME) {
    return res.status(429).json({ 
      message: 'Too many login attempts. Please try again later.',
      lockoutTime: Math.ceil((LOCKOUT_TIME - (now - attempts.lastAttempt)) / 1000 / 60)
    });
  }
  
  if (now - attempts.lastAttempt > LOCKOUT_TIME) {
    adminLoginAttempts.delete(ip);
  }
  
  next();
};

const validateEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validatePassword = (password) => password && password.length >= 6;

/* ADMIN LOGIN */
router.post('/login', adminRateLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;
    const ip = req.ip;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }

    // Find admin by email
    const admin = await Admin.findOne({ 
      email: email.toLowerCase().trim(),
      isActive: true 
    });
    
    if (!admin) {
      // Increment failed attempts
      const attempts = adminLoginAttempts.get(ip) || { count: 0, lastAttempt: 0 };
      adminLoginAttempts.set(ip, { count: attempts.count + 1, lastAttempt: Date.now() });
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Check if account is locked
    if (admin.isLocked) {
      return res.status(423).json({ 
        message: "Account is temporarily locked due to too many failed login attempts. Please try again later.",
        lockUntil: admin.lockUntil
      });
    }

    // Verify password
    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      // Increment login attempts for this admin
      await admin.incLoginAttempts();
      
      // Also increment IP-based attempts
      const attempts = adminLoginAttempts.get(ip) || { count: 0, lastAttempt: 0 };
      adminLoginAttempts.set(ip, { count: attempts.count + 1, lastAttempt: Date.now() });
      
      return res.status(401).json({ message: "Invalid email or password" });
    }

    // Reset login attempts on successful login
    await admin.resetLoginAttempts();
    adminLoginAttempts.delete(ip);

    // Generate JWT token
    const token = jwt.sign(
      { 
        adminId: admin._id, 
        role: admin.role,
        permissions: admin.permissions
      }, 
      JWT_SECRET, 
      { expiresIn: '8h' } // Shorter expiry for admin sessions
    );

    // Return success response
    res.json({
      message: "Admin login successful",
      token,
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions,
        lastLogin: admin.lastLogin
      }
    });

  } catch (error) {
    console.error('Admin login error:', error);
    res.status(500).json({ message: 'Server error during login' });
  }
});

/* ADMIN PROFILE */
router.get('/profile', auth, async (req, res) => {
  try {
    // Check if the authenticated user is an admin
    const admin = await Admin.findById(req.user.adminId || req.user.userId).select('-password');
    
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    if (!admin.isActive) {
      return res.status(403).json({ message: 'Admin account is deactivated' });
    }

    res.json({
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions,
        lastLogin: admin.lastLogin,
        createdAt: admin.createdAt
      }
    });
  } catch (error) {
    console.error('Get admin profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/* UPDATE ADMIN PROFILE */
router.put('/profile', auth, async (req, res) => {
  try {
    const { name } = req.body;
    
    if (!name || name.trim().length === 0) {
      return res.status(400).json({ message: 'Name is required' });
    }

    const admin = await Admin.findById(req.user.adminId || req.user.userId);
    
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    if (!admin.isActive) {
      return res.status(403).json({ message: 'Admin account is deactivated' });
    }

    // Update admin profile
    admin.name = name.trim();
    await admin.save();

    res.json({
      message: 'Profile updated successfully',
      admin: {
        id: admin._id,
        name: admin.name,
        email: admin.email,
        role: admin.role,
        permissions: admin.permissions
      }
    });
  } catch (error) {
    console.error('Update admin profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/* CHANGE ADMIN PASSWORD */
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }

    if (!validatePassword(newPassword)) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const admin = await Admin.findById(req.user.adminId || req.user.userId);
    
    if (!admin) {
      return res.status(404).json({ message: 'Admin not found' });
    }

    // Verify current password
    const isCurrentPasswordValid = await admin.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedNewPassword = await bcrypt.hash(newPassword, 12);
    admin.password = hashedNewPassword;
    await admin.save();

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change admin password error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

/* LOGOUT */
router.post('/logout', auth, async (req, res) => {
  try {
    // In a more sophisticated setup, you might want to blacklist the token
    // For now, we'll just send a success response
    res.json({ message: 'Logout successful' });
  } catch (error) {
    console.error('Admin logout error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;