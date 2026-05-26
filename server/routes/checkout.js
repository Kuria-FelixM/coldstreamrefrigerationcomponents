const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const { initiateMpesaPayment } = require('../config/mpesa');

const SHIPPING_COST = 500;

function getItemPrice(item) {
  return item.is_on_sale && item.sale_price ? Number(item.sale_price) : Number(item.price);
}

// Get checkout page
router.get('/', async (req, res) => {
  try {
    const sessionId = req.sessionID;
    const cartItems = await Cart.getItems(sessionId);

    if (cartItems.length === 0) {
      return res.redirect('/shop');
    }

    const total = await Cart.getTotal(sessionId);

    res.render('checkout', {
      cartItems,
      total,
      shippingCost: SHIPPING_COST,
    });
  } catch (error) {
    console.error('Error loading checkout:', error);
    res.status(500).send('Error loading checkout');
  }
});

// Process checkout (create order)
router.post('/', async (req, res) => {
  try {
    const sessionId = req.sessionID;
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      city,
      postalCode,
      paymentMethod,
    } = req.body;

    // Validate required fields
    if (!customerName || !customerPhone || !shippingAddress || !city) {
      return res.status(400).json({
        success: false,
        message: 'Please fill all required fields',
      });
    }

    // Get cart items
    const cartItems = await Cart.getItems(sessionId);
    if (cartItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Cart is empty',
      });
    }

    // Calculate total
    let subtotal = 0;
    for (const item of cartItems) {
      if (Number(item.quantity) > Number(item.stock_quantity)) {
        return res.status(400).json({
          success: false,
          message: `${item.name} no longer has enough stock for the requested quantity`,
        });
      }

      const price = getItemPrice(item);
      subtotal += price * Number(item.quantity);
    }

    const total = subtotal + SHIPPING_COST;

    const orderNumber = `ORD-${Date.now()}`;

    const orderData = {
      order_number: orderNumber,
      customer_name: customerName,
      customer_email: customerEmail,
      customer_phone: customerPhone,
      shipping_address: shippingAddress,
      city,
      postal_code: postalCode,
      shipping_cost: SHIPPING_COST,
      total_price: total,
      payment_method: paymentMethod || 'mpesa',
    };

    const order = await Order.create(orderData);

    for (const item of cartItems) {
      const price = getItemPrice(item);
      await Order.addItem(order.id, item.product_id, item.quantity, price);
    }

    await Cart.clear(sessionId);

    try {
      const mpesaPayment = await initiateMpesaPayment({
        orderId: order.id,
        orderNumber,
        customerEmail: customerEmail || 'noemail@example.com',
        customerPhone,
        amount: total,
        description: `Coldstream Order ${orderNumber}`,
      });

      if (mpesaPayment?.order_tracking_id || mpesaPayment?.OrderTrackingId) {
        await Order.updatePaymentRef(
          order.id,
          mpesaPayment.order_tracking_id || mpesaPayment.OrderTrackingId,
          'pending'
        );
      }

      return res.json({
        success: true,
        message: mpesaPayment?.redirect_url
          ? 'Order created. Continue to M-Pesa payment.'
          : 'Order created successfully.',
        orderId: order.id,
        orderNumber,
        paymentUrl: mpesaPayment?.redirect_url || null,
        paymentMethod: 'mpesa',
      });
    } catch (error) {
      console.error('M-Pesa error:', error.message);
      return res.json({
        success: true,
        message: 'Order created. M-Pesa link is not available right now, please contact support to complete payment.',
        orderId: order.id,
        orderNumber,
        paymentMethod: 'mpesa',
      });
    }
  } catch (error) {
    console.error('Error processing checkout:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing order',
    });
  }
});

module.exports = router;
