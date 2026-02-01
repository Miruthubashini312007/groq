const express = require('express');
const DeliveryStaff = require('../models/DeliveryStaff');
const router = express.Router();

// GET /api/delivery-staff - Get all delivery staff
router.get('/', async (req, res) => {
  try {
    const staff = await DeliveryStaff.find().sort({ createdAt: -1 });
    res.json(staff);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST /api/delivery-staff - Create new staff member
router.post('/', async (req, res) => {
  try {
    const { name, phone, email, vehicle } = req.body;
    
    const staff = new DeliveryStaff({
      name,
      phone,
      email,
      vehicle
    });
    
    const savedStaff = await staff.save();
    res.status(201).json(savedStaff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT /api/delivery-staff/:id - Update staff member
router.put('/:id', async (req, res) => {
  try {
    const staff = await DeliveryStaff.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    
    res.json(staff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE /api/delivery-staff/:id - Delete staff member
router.delete('/:id', async (req, res) => {
  try {
    const staff = await DeliveryStaff.findByIdAndDelete(req.params.id);
    if (!staff) {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    res.json({ message: 'Staff member deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT /api/delivery-staff/:id/status - Toggle staff status
router.put('/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const staff = await DeliveryStaff.findByIdAndUpdate(
      req.params.id,
      { status },
      { new: true }
    );
    
    if (!staff) {
      return res.status(404).json({ message: 'Staff member not found' });
    }
    
    res.json(staff);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;