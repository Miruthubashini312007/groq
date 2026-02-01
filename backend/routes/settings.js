const express = require('express');
const Settings = require('../models/Settings');
const router = express.Router();

// GET /api/settings - Get store settings
router.get('/', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    // Create default settings if none exist
    if (!settings) {
      settings = new Settings({});
      await settings.save();
    }
    
    res.json(settings);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/settings - Update store settings
router.put('/', async (req, res) => {
  try {
    let settings = await Settings.findOne();
    
    if (!settings) {
      settings = new Settings(req.body);
    } else {
      Object.assign(settings, req.body);
    }
    
    const savedSettings = await settings.save();
    res.json(savedSettings);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// GET /api/settings/public - Get public settings (for frontend)
router.get('/public', async (req, res) => {
  try {
    const settings = await Settings.findOne().select(
      'storeName currency deliveryFee freeDeliveryThreshold orderProcessingTime maxDeliveryDistance'
    );
    
    res.json(settings || {
      storeName: 'FreshMart',
      currency: 'INR',
      deliveryFee: 50,
      freeDeliveryThreshold: 500,
      orderProcessingTime: '2-4',
      maxDeliveryDistance: 25
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;