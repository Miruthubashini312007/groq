const express = require('express');
const {
  getPublishedBlogs,
  getBlogById,
  getAllBlogs,
  createBlog,
  updateBlog,
  deleteBlog,
  getCategories
} = require('../controllers/blogController');
const router = express.Router();

// Public routes
router.get('/', getPublishedBlogs);
router.get('/categories', getCategories);
router.get('/:id', getBlogById);

// Admin routes
router.get('/admin/all', getAllBlogs);
router.post('/admin', createBlog);
router.put('/admin/:id', updateBlog);
router.delete('/admin/:id', deleteBlog);

module.exports = router;