const express = require('express');
const Banner = require('../models/Banner');
const auth = require('../middleware/auth');

const router = express.Router();

// GET /api/banners - Get all banners
router.get('/', async (req, res) => {
  try {
    const banners = await Banner.find({ active: true }).sort({ position: 1, createdAt: -1 });
    res.json({ banners });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/banners - Create banner
router.post('/', async (req, res) => {
  try {
    const banner = new Banner(req.body);
    await banner.save();
    res.status(201).json(banner);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT /api/banners/:id - Update banner
router.put('/:id', async (req, res) => {
  try {
    const banner = await Banner.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    if (!banner) {
      return res.status(404).json({ message: 'Banner not found' });
    }
    res.json(banner);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/banners/:id - Delete banner
router.delete('/:id', async (req, res) => {
  try {
    const banner = await Banner.findByIdAndDelete(req.params.id);
    if (!banner) {
      return res.status(404).json({ message: 'Banner not found' });
    }
    res.json({ message: 'Banner deleted successfully', banner });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;