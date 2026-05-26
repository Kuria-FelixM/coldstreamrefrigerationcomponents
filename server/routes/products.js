const express = require('express');
const router = express.Router();
const Product = require('../models/Product');
const Cart = require('../models/Cart');

// Get all products (shop page)
router.get('/', async (req, res) => {
  try {
    const { category } = req.query;
    const products = category && category !== 'all'
      ? await Product.getByCategory(category)
      : await Product.getAll();
    const categories = await Product.getCategories();
    
    res.render('shop', {
      products,
      categories,
      selectedCategory: category || 'all',
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).send('Error loading shop');
  }
});

// Get products by category
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const products = await Product.getByCategory(category);
    const categories = await Product.getCategories();

    res.render('shop', {
      products,
      categories,
      selectedCategory: category,
    });
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).send('Error loading category');
  }
});

// Get single product details
router.get('/:id', async (req, res) => {
  try {
    const product = await Product.getById(req.params.id);
    
    if (!product) {
      return res.status(404).send('Product not found');
    }

    const categories = await Product.getCategories();
    res.render('product-detail', {
      product,
      categories,
    });
  } catch (error) {
    console.error('Error fetching product:', error);
    res.status(500).send('Error loading product');
  }
});

// API: Add to cart (AJAX)
router.post('/api/add-to-cart', async (req, res) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Math.max(1, Number(req.body.quantity) || 1);
    const sessionId = req.sessionID;

    // Verify product exists and has stock
    const product = await Product.getById(productId);
    if (!product) {
      return res.status(404).json({ success: false, message: 'Product not found' });
    }

    if (Number(product.stock_quantity) < quantity) {
      return res.status(400).json({ success: false, message: 'Insufficient stock' });
    }

    // Add to cart
    await Cart.addItem(sessionId, productId, quantity);

    // Get updated cart
    const cartItems = await Cart.getItems(sessionId);
    const total = await Cart.getTotal(sessionId);
    const cartCount = cartItems.reduce((sum, item) => sum + Number(item.quantity), 0);

    res.json({
      success: true,
      message: 'Added to cart',
      cartCount,
      total,
    });
  } catch (error) {
    console.error('Error adding to cart:', error);
    res.status(500).json({ success: false, message: 'Error adding to cart' });
  }
});

// Get cart (AJAX)
router.get('/api/cart', async (req, res) => {
  try {
    const sessionId = req.sessionID;
    const cartItems = await Cart.getItems(sessionId);
    const total = await Cart.getTotal(sessionId);

    res.json({
      success: true,
      items: cartItems,
      total,
      count: cartItems.reduce((sum, item) => sum + Number(item.quantity), 0),
    });
  } catch (error) {
    console.error('Error fetching cart:', error);
    res.status(500).json({ success: false, message: 'Error fetching cart' });
  }
});

// Update cart item quantity (AJAX)
router.post('/api/update-cart', async (req, res) => {
  try {
    const productId = Number(req.body.productId);
    const quantity = Number(req.body.quantity);
    const sessionId = req.sessionID;

    if (quantity > 0) {
      const product = await Product.getById(productId);
      if (!product) {
        return res.status(404).json({ success: false, message: 'Product not found' });
      }

      if (quantity > Number(product.stock_quantity)) {
        return res.status(400).json({ success: false, message: 'Quantity exceeds available stock' });
      }
    }

    await Cart.updateQuantity(sessionId, productId, quantity);

    const cartItems = await Cart.getItems(sessionId);
    const total = await Cart.getTotal(sessionId);

    res.json({
      success: true,
      items: cartItems,
      total,
      count: cartItems.reduce((sum, item) => sum + Number(item.quantity), 0),
    });
  } catch (error) {
    console.error('Error updating cart:', error);
    res.status(500).json({ success: false, message: 'Error updating cart' });
  }
});

// Remove from cart (AJAX)
router.post('/api/remove-from-cart', async (req, res) => {
  try {
    const productId = Number(req.body.productId);
    const sessionId = req.sessionID;

    await Cart.removeItem(sessionId, productId);

    const cartItems = await Cart.getItems(sessionId);
    const total = await Cart.getTotal(sessionId);

    res.json({
      success: true,
      items: cartItems,
      total,
      count: cartItems.reduce((sum, item) => sum + Number(item.quantity), 0),
    });
  } catch (error) {
    console.error('Error removing from cart:', error);
    res.status(500).json({ success: false, message: 'Error removing from cart' });
  }
});

module.exports = router;
