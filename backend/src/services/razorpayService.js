const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay instance (only if keys are configured)
let razorpay = null;

if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
  razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  console.log('💳 Razorpay initialized');
} else {
  console.warn('⚠️  Razorpay keys not configured - UPI payments will not work');
}

/**
 * Create a Razorpay order for deposit
 * @param {number} amountInINR - Amount in Indian Rupees
 * @param {string} userId - User ID for reference
 * @returns {Promise<Object>} Razorpay order object
 */
async function createOrder(amountInINR, userId) {
  if (!razorpay) {
    throw new Error('Razorpay is not configured. Please add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to .env');
  }
  
  const options = {
    amount: Math.round(amountInINR * 100), // Razorpay expects amount in paise
    currency: 'INR',
    receipt: `deposit_${userId}_${Date.now()}`,
    notes: {
      userId: userId,
      purpose: 'wallet_deposit'
    }
  };

  const order = await razorpay.orders.create(options);
  return order;
}

/**
 * Verify Razorpay payment signature
 * @param {string} orderId - Razorpay order ID
 * @param {string} paymentId - Razorpay payment ID
 * @param {string} signature - Payment signature from Razorpay
 * @returns {boolean} Whether signature is valid
 */
function verifyPaymentSignature(orderId, paymentId, signature) {
  const body = orderId + '|' + paymentId;
  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body.toString())
    .digest('hex');
  
  return expectedSignature === signature;
}

/**
 * Get Razorpay Key ID (for frontend)
 */
function getKeyId() {
  return process.env.RAZORPAY_KEY_ID;
}

module.exports = {
  createOrder,
  verifyPaymentSignature,
  getKeyId,
};
