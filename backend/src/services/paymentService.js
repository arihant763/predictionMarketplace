/**
 * Payment Service - Stripe Integration
 * Handles deposits, withdrawals, and webhook processing
 */

const Stripe = require('stripe');

// Initialize Stripe with secret key
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * Create a Stripe Checkout Session for deposits
 * @param {string} userId - User ID
 * @param {number} amount - Amount in dollars
 * @param {string} userEmail - User email for receipt
 * @returns {Promise<Object>} Checkout session
 */
async function createCheckoutSession(userId, amount, userEmail) {
  // Amount in cents for Stripe
  const amountInCents = Math.round(amount * 100);
  
  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    mode: 'payment',
    customer_email: userEmail,
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: 'PredictMarket Wallet Deposit',
            description: `Add $${amount.toFixed(2)} to your wallet`,
          },
          unit_amount: amountInCents,
        },
        quantity: 1,
      },
    ],
    metadata: {
      userId: userId,
      type: 'DEPOSIT',
    },
    success_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/wallet?success=true&amount=${amount}`,
    cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:3000'}/wallet?canceled=true`,
  });
  
  return session;
}

/**
 * Verify and parse Stripe webhook payload
 * @param {Buffer} rawBody - Raw request body
 * @param {string} signature - Stripe signature header
 * @returns {Object} Verified event
 */
function verifyWebhook(rawBody, signature) {
  return stripe.webhooks.constructEvent(
    rawBody,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET
  );
}

/**
 * Create a payout (withdrawal) - Simplified version
 * Note: Full implementation requires Stripe Connect for real payouts
 * @param {Object} user - User object
 * @param {number} amount - Amount to withdraw
 * @param {string} method - Withdrawal method
 * @returns {Promise<Object>} Payout result
 */
async function createPayout(user, amount, method) {
  // For production, you would:
  // 1. Use Stripe Connect to onboard users
  // 2. Transfer funds to their connected account
  // 3. Or manually process via bank transfer
  
  // For now, we just log and return pending status
  console.log(`💸 Withdrawal request: $${amount} for user ${user.id} via ${method}`);
  
  return {
    success: true,
    status: 'PENDING',
    message: 'Withdrawal request received. Manual processing required.',
  };
}

module.exports = {
  stripe,
  createCheckoutSession,
  verifyWebhook,
  createPayout,
};
