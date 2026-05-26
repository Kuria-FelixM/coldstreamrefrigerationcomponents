const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const { verifyMpesaPayment } = require('../config/mpesa');

function isSuccessfulStatus(status) {
  return ['1', 'COMPLETED', 'PAID'].includes(String(status).toUpperCase());
}

// M-Pesa callback (Pesapal webhook)
router.post('/mpesa-callback', async (req, res) => {
  try {
    const { OrderTrackingId, OrderTrackId, OrderMerchantReference, OrderStatus, status } = req.body;
    const trackingId = OrderTrackingId || OrderTrackId || null;

    console.log('M-Pesa Callback:', req.body);

    if (isSuccessfulStatus(OrderStatus || status)) {
      const order = await Order.getById(OrderMerchantReference);
      if (order) {
        await Order.completePayment(order.id, trackingId);
        console.log(`Order ${order.order_number} marked as paid`);
      }
    }

    // Pesapal expects this response
    res.json({
      status: 200,
    });
  } catch (error) {
    console.error('M-Pesa callback error:', error);
    res.json({
      status: 400,
      error: error.message,
    });
  }
});

// Verify M-Pesa payment status
router.get('/verify/:orderId', async (req, res) => {
  try {
    const order = await Order.getById(req.params.orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: 'Order not found',
      });
    }

    // If already paid, return success
    if (order.status === 'paid') {
      return res.json({
        success: true,
        message: 'Payment verified',
        order,
      });
    }

    // Try to verify with M-Pesa if we have a payment ref
    if (order.payment_ref) {
      try {
        const verification = await verifyMpesaPayment(order.payment_ref);
        if (verification && isSuccessfulStatus(verification.payment_status_description || verification.status || verification.payment_status_code)) {
          const paidOrder = await Order.completePayment(order.id, order.payment_ref);
          return res.json({
            success: true,
            message: 'Payment verified',
            order: paidOrder,
          });
        }
      } catch (error) {
        console.error('Verification error:', error);
      }
    }

    res.json({
      success: false,
      message: 'Payment not yet confirmed',
      order,
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying payment',
    });
  }
});

module.exports = router;
