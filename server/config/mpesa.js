require('dotenv').config();
const axios = require('axios');

const MPESA_CONFIG = {
  vendor: process.env.MPESA_VENDOR || 'pesapal',
  apiKey: process.env.MPESA_API_KEY,
  baseUrl: process.env.MPESA_BASE_URL || 'https://cybqa.pesapal.com/pesapalv3',
  callbackUrl: process.env.MPESA_CALLBACK_URL,
  notificationId: process.env.MPESA_NOTIFICATION_ID,
};

function isMpesaConfigured() {
  return Boolean(MPESA_CONFIG.apiKey && MPESA_CONFIG.callbackUrl);
}

async function initiateMpesaPayment(orderData) {
  if (!isMpesaConfigured()) {
    return null;
  }

  try {
    const {
      orderId,
      orderNumber,
      customerEmail,
      customerPhone,
      amount,
      description,
    } = orderData;

    const payload = {
      id: String(orderId),
      currency: 'KES',
      amount: Number(amount),
      description,
      callback_url: MPESA_CONFIG.callbackUrl,
      notification_id: MPESA_CONFIG.notificationId || '',
      billing_address: {
        email_address: customerEmail,
        phone_number: customerPhone,
      },
      branch: 'Coldstream Refrigeration',
      reference: orderNumber,
    };

    const response = await axios.post(`${MPESA_CONFIG.baseUrl}/api/Transactions/SubmitOrderRequest`, payload, {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${MPESA_CONFIG.apiKey}`,
      },
      timeout: 15000,
    });

    const redirectUrl = response.data?.redirect_url || response.data?.payment_url || null;

    return {
      ...response.data,
      redirect_url: redirectUrl,
    };
  } catch (error) {
    const reason = error.response?.data || error.message;
    console.error('M-Pesa initiation error:', reason);
    throw error;
  }
}

async function verifyMpesaPayment(reference) {
  if (!isMpesaConfigured()) {
    return null;
  }

  try {
    const response = await axios.get(`${MPESA_CONFIG.baseUrl}/api/Transactions/GetTransactionStatus`, {
      params: {
        orderTrackingId: reference,
        currency: 'KES',
      },
      headers: {
        Authorization: `Bearer ${MPESA_CONFIG.apiKey}`,
      },
      timeout: 15000,
    });

    return response.data;
  } catch (error) {
    const reason = error.response?.data || error.message;
    console.error('M-Pesa verification error:', reason);
    throw error;
  }
}

module.exports = {
  initiateMpesaPayment,
  verifyMpesaPayment,
  MPESA_CONFIG,
  isMpesaConfigured,
};
