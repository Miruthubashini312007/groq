const express = require('express');
const Contact = require('../models/Contact');
const auth = require('../middleware/auth');
const router = express.Router();

// Rate limiting for contact form
const contactAttempts = new Map();
const MAX_CONTACT_ATTEMPTS = 3;
const CONTACT_LOCKOUT_TIME = 60 * 60 * 1000; // 1 hour

const contactRateLimiter = (req, res, next) => {
  const ip = req.ip;
  const now = Date.now();
  const attempts = contactAttempts.get(ip) || { count: 0, lastAttempt: 0 };
  
  if (attempts.count >= MAX_CONTACT_ATTEMPTS && now - attempts.lastAttempt < CONTACT_LOCKOUT_TIME) {
    return res.status(429).json({ message: 'Too many contact submissions. Try again later.' });
  }
  
  if (now - attempts.lastAttempt > CONTACT_LOCKOUT_TIME) {
    contactAttempts.delete(ip);
  }
  
  next();
};

// POST /api/contact - Submit contact form
router.post('/', contactRateLimiter, async (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    const ip = req.ip;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ message: 'Name, email, subject and message are required' });
    }
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ message: 'Invalid email format' });
    }
    
    if (message.length < 10 || message.length > 1000) {
      return res.status(400).json({ message: 'Message must be between 10 and 1000 characters' });
    }

    const contact = new Contact({ 
      name: name.trim(), 
      email: email.toLowerCase().trim(), 
      phone: phone?.trim(), 
      subject: subject.trim(), 
      message: message.trim() 
    });
    await contact.save();
    
    // Track successful submission
    const attempts = contactAttempts.get(ip) || { count: 0, lastAttempt: 0 };
    contactAttempts.set(ip, { count: attempts.count + 1, lastAttempt: Date.now() });

    res.status(201).json({ message: 'Contact form submitted successfully' });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

// GET /api/contact - Get all contact submissions (admin use)
router.get('/', auth, async (req, res) => {
  try {
    const { page = 1, limit = 20, status } = req.query;
    const pageNum = Math.max(1, parseInt(page));
    const limitNum = Math.min(100, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * limitNum;
    
    let filter = {};
    if (status) filter.status = status;
    
    const [contacts, total] = await Promise.all([
      Contact.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
      Contact.countDocuments(filter)
    ]);
    
    res.json({
      contacts,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        pages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
});

module.exports = router;