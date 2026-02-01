const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

const Admin = require('./models/Admin');

const createDefaultAdmin = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    // Check if admin already exists
    const existingAdmin = await Admin.findOne({ email: 'admin@freshmart.com' });
    if (existingAdmin) {
      console.log('Admin already exists!');
      console.log('Email: admin@freshmart.com');
      console.log('Password: admin123');
      process.exit(0);
    }

    // Hash password
    const hashedPassword = await bcrypt.hash('admin123', 12);

    // Create admin
    const admin = new Admin({
      name: 'FreshMart Admin',
      email: 'admin@freshmart.com',
      password: hashedPassword,
      role: 'super_admin',
      permissions: ['dashboard', 'products', 'orders', 'customers', 'categories', 'blogs', 'coupons', 'banners', 'reviews', 'payments', 'settings', 'delivery'],
      isActive: true
    });

    await admin.save();
    
    console.log('✅ Default admin created successfully!');
    console.log('📧 Email: admin@freshmart.com');
    console.log('🔑 Password: admin123');
    console.log('');
    console.log('⚠️  Please change the password after first login for security!');
    
  } catch (error) {
    console.error('Error creating admin:', error);
  } finally {
    mongoose.connection.close();
  }
};

createDefaultAdmin();