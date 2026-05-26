const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const Product = require('../models/Product');
const Order = require('../models/Order');
const { requireLogin, requireGuest } = require('../middleware/auth');
require('dotenv').config();

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '../uploads'));
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, WebP allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
});

// Admin login page
router.get('/login', requireGuest, (req, res) => {
  res.render('admin-login', { error: null });
});

// Admin login submit
router.post('/login', requireGuest, (req, res) => {
  const { username, password } = req.body;

  // Simple auth (in production, use database)
  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD
  ) {
    req.session.userId = 1;
    res.redirect('/admin/dashboard');
  } else {
    res.render('admin-login', { error: 'Invalid username or password' });
  }
});

// Admin dashboard
router.get('/dashboard', requireLogin, async (req, res) => {
  try {
    const products = await Product.getAll();
    const orders = await Order.getAll(10);
    const categories = await Product.getCategories();

    res.render('admin-dashboard', {
      products,
      orders,
      categories,
      productCount: products.length,
      orderCount: orders.length,
    });
  } catch (error) {
    console.error('Error loading dashboard:', error);
    res.status(500).send('Error loading dashboard');
  }
});

// Get all products (admin list)
router.get('/products', requireLogin, async (req, res) => {
  try {
    const products = await Product.getAll();
    const categories = await Product.getCategories();

    res.render('admin-products-list', {
      products,
      categories,
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).send('Error loading products');
  }
});

// Product form (new or edit)
router.get('/products/form', requireLogin, async (req, res) => {
  try {
    const categories = await Product.getCategories();
    const productId = req.query.id;
    let product = null;

    if (productId) {
      product = await Product.getById(productId);
      if (!product) {
        return res.status(404).send('Product not found');
      }
    }

    res.render('admin-product-form', {
      product,
      categories,
      isEdit: !!productId,
    });
  } catch (error) {
    console.error('Error loading form:', error);
    res.status(500).send('Error loading form');
  }
});

// Create/Update product
router.post('/products', requireLogin, upload.single('image'), async (req, res) => {
  try {
    const {
      productId,
      name,
      description,
      category,
      price,
      salePrice,
      isOnSale,
      stockQuantity,
      sku,
    } = req.body;

    // Validate required fields
    if (!name || !price || !stockQuantity || !category) {
      return res.status(400).json({
        success: false,
        message: 'Please fill all required fields',
      });
    }

    let imageUrl = '';
    if (req.file) {
      imageUrl = `/uploads/${req.file.filename}`;
    }

    const productData = {
      name,
      description,
      category,
      price: parseFloat(price),
      sale_price: salePrice ? parseFloat(salePrice) : null,
      is_on_sale: isOnSale === 'on' || isOnSale === true,
      stock_quantity: parseInt(stockQuantity),
      sku: sku || '',
      image_url: imageUrl || null,
    };

    let product;
    if (productId) {
      // Update existing
      if (!imageUrl) {
        const existing = await Product.getById(productId);
        productData.image_url = existing.image_url;
      }
      product = await Product.update(productId, productData);
    } else {
      // Create new
      product = await Product.create(productData);
    }

    res.json({
      success: true,
      message: productId ? 'Product updated successfully' : 'Product created successfully',
      product,
    });
  } catch (error) {
    console.error('Error saving product:', error);
    res.status(500).json({
      success: false,
      message: 'Error saving product',
    });
  }
});

// Delete product
router.post('/products/:id/delete', requireLogin, async (req, res) => {
  try {
    await Product.delete(req.params.id);
    res.json({
      success: true,
      message: 'Product deleted successfully',
    });
  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting product',
    });
  }
});

// Get all orders
router.get('/orders', requireLogin, async (req, res) => {
  try {
    const orders = await Order.getAll(50);

    res.render('admin-orders', {
      orders,
    });
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).send('Error loading orders');
  }
});

// Get order details
router.get('/orders/:id', requireLogin, async (req, res) => {
  try {
    const order = await Order.getById(req.params.id);
    if (!order) {
      return res.status(404).send('Order not found');
    }

    const items = await Order.getItems(req.params.id);

    res.render('admin-order-detail', {
      order,
      items,
    });
  } catch (error) {
    console.error('Error fetching order:', error);
    res.status(500).send('Error loading order');
  }
});

// Update order status
router.post('/orders/:id/status', requireLogin, async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['pending', 'paid', 'processing', 'shipped', 'delivered'];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid status',
      });
    }

    const order = await Order.updateStatus(req.params.id, status);

    res.json({
      success: true,
      message: 'Order status updated',
      order,
    });
  } catch (error) {
    console.error('Error updating order:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating order',
    });
  }
});

// Admin logout
router.get('/logout', (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).send('Error logging out');
    }
    res.redirect('/');
  });
});

module.exports = router;
