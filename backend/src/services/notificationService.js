/**
 * Notification Service
 * Handles email and SMS notifications for the prediction marketplace
 */

const nodemailer = require('nodemailer');

// Email configuration - using Ethereal for testing (free fake SMTP)
// In production, replace with real SMTP credentials (Gmail, SendGrid, etc.)
let emailTransporter = null;

// Initialize email transporter
async function initEmailTransporter() {
  // Use environment variables for real SMTP if available
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    emailTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || '587'),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
    console.log('📧 Email service initialized (Production Mode)');
    return emailTransporter;
  }

  // Fallback to Ethereal for demo/testing
  try {
    const testAccount = await nodemailer.createTestAccount();
    
    emailTransporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: {
        user: testAccount.user,
        pass: testAccount.pass,
      },
    });
    
    console.log('📧 Email service initialized (Test Mode)');
    console.log(`   Preview emails at: https://ethereal.email/login`);
    console.log(`   Test credentials: ${testAccount.user}`);
  } catch (error) {
    console.error('Failed to initialize test email account:', error);
  }
  
  return emailTransporter;
}

// Initialize on module load
initEmailTransporter().catch(console.error);

/**
 * Send email notification for a new prediction
 */
async function sendPredictionEmail(user, stock, prediction) {
  // Strict check for user preference
  if (!user.email_notifications) {
    console.log(`Skipping email notification for ${user.email} (Preference disabled)`);
    return { success: false, error: 'Preference disabled' };
  }

  if (!emailTransporter) {
    console.log('Email transporter not ready, skipping email notification');
    return null;
  }
  
  const directionEmoji = prediction.direction === 'BULL' ? '🟢' : 
                         prediction.direction === 'BEAR' ? '🔴' : '🟡';
  
  const timeframeText = prediction.timeframe === '1D' ? '1 Day' :
                        prediction.timeframe === '1W' ? '1 Week' : '1 Month';
  
  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: 'Arial', sans-serif; background: #0a0a0f; color: #ffffff; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: #12121a; border-radius: 16px; padding: 30px; }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #6366f1; }
        .title { font-size: 20px; margin-top: 10px; }
        .card { background: #1a1a24; border-radius: 12px; padding: 20px; margin: 20px 0; }
        .stock-symbol { font-size: 28px; font-weight: bold; color: #6366f1; }
        .direction { font-size: 18px; margin: 10px 0; }
        .bull { color: #10b981; }
        .bear { color: #ef4444; }
        .detail { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #2a2a34; }
        .label { color: #a0a0b0; }
        .value { font-weight: bold; }
        .footer { text-align: center; margin-top: 30px; color: #6b6b7b; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="logo">📈 PredictMarket</div>
          <div class="title">New Prediction Created!</div>
        </div>
        
        <div class="card">
          <div class="stock-symbol">${stock.symbol}</div>
          <div style="color: #a0a0b0; margin-bottom: 15px;">${stock.name}</div>
          
          <div class="direction ${prediction.direction.toLowerCase()}">
            ${directionEmoji} ${prediction.direction} Prediction
          </div>
          
          <div style="margin-top: 20px;">
            <div class="detail">
              <span class="label">Timeframe</span>
              <span class="value">${timeframeText}</span>
            </div>
            <div class="detail">
              <span class="label">Confidence</span>
              <span class="value">${prediction.confidence}%</span>
            </div>
            <div class="detail">
              <span class="label">Entry Price</span>
              <span class="value">$${parseFloat(prediction.entry_price).toFixed(2)}</span>
            </div>
            ${prediction.target_price ? `
            <div class="detail">
              <span class="label">Target Price</span>
              <span class="value">$${parseFloat(prediction.target_price).toFixed(2)}</span>
            </div>
            ` : ''}
          </div>
        </div>
        
        <p style="text-align: center; color: #a0a0b0;">
          Your prediction has been recorded. We'll notify you when the result is available!
        </p>
        
        <div class="footer">
          <p>© 2026 PredictMarket. All predictions are for educational purposes only.</p>
          <p>Not financial advice. Trade responsibly.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  try {
    const fromName = process.env.SMTP_FROM_NAME || 'PredictMarket';
    const fromEmail = process.env.SMTP_FROM_EMAIL || 'notifications@predictmarket.com';

    const info = await emailTransporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: user.email,
      subject: `${directionEmoji} New ${prediction.direction} Prediction on ${stock.symbol}`,
      html: emailHtml,
    });
    
    console.log(`📧 Email sent to ${user.email}: ${info.messageId}`);
    if (!process.env.SMTP_HOST) {
      console.log(`   Preview URL: ${nodemailer.getTestMessageUrl(info)}`);
    }
    
    return {
      success: true,
      messageId: info.messageId,
      previewUrl: !process.env.SMTP_HOST ? nodemailer.getTestMessageUrl(info) : null
    };
  } catch (error) {
    console.error('Failed to send email:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send Password Reset email
 */
async function sendPasswordResetEmail(email, code) {
  if (!emailTransporter) {
    console.log('Email transporter not ready, skipping password reset email');
    return null;
  }
  
  const emailHtml = `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: 'Arial', sans-serif; background: #0a0a0f; color: #ffffff; padding: 20px; }
        .container { max-width: 600px; margin: 0 auto; background: #12121a; border-radius: 16px; padding: 30px; border: 1px solid #2a2a34; }
        .header { text-align: center; margin-bottom: 30px; }
        .logo { font-size: 24px; font-weight: bold; color: #6366f1; }
        .title { font-size: 20px; margin-top: 10px; color: #ffffff; }
        .code-box { background: #1a1a24; border-radius: 12px; padding: 30px; text-align: center; margin: 25px 0; border: 1px dashed #ef4444; }
        .code { font-size: 42px; font-weight: bold; color: #ef4444; letter-spacing: 15px; margin-left: 15px; }
        .footer { text-align: center; margin-top: 30px; color: #6b6b7b; font-size: 12px; }
        .warning { color: #a0a0b0; font-size: 14px; text-align: center; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <div class="logo">📈 PredictMarket</div>
          <div class="title">Password Reset Request</div>
        </div>
        
        <p style="text-align: center; color: #a0a0b0;">
          You requested to reset your password. Use the verification code below to proceed. This code will expire in 10 minutes.
        </p>
        
        <div class="code-box">
          <div class="code">${code}</div>
        </div>
        
        <p class="warning">
          If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
        </p>
        
        <div class="footer">
          <p>© 2026 PredictMarket. All predictions are for educational purposes only.</p>
        </div>
      </div>
    </body>
    </html>
  `;
  
  try {
    const fromName = process.env.SMTP_FROM_NAME || 'PredictMarket';
    const fromEmail = process.env.SMTP_FROM_EMAIL || 'auth@predictmarket.com';

    const info = await emailTransporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: email,
      subject: `${code} is your PredictMarket password reset code`,
      html: emailHtml,
    });
    
    console.log(`📧 Password reset email sent to ${email}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('Failed to send password reset email:', error);
    return { success: false, error: error.message };
  }
}

/**
 * Send SMS notification for a new prediction
 * Using a mock implementation - in production, use Twilio, AWS SNS, etc.
 */
async function sendPredictionSMS(user, stock, prediction) {
  // Strict check for user preference
  if (!user.sms_notifications) {
    console.log(`Skipping SMS notification for ${user.phone} (Preference disabled)`);
    return { success: false, error: 'Preference disabled' };
  }

  // Check if user has a phone number
  if (!user.phone) {
    console.log('User has no phone number, skipping SMS notification');
    return null;
  }
  
  const directionEmoji = prediction.direction === 'BULL' ? '🟢' : 
                         prediction.direction === 'BEAR' ? '🔴' : '🟡';
  
  const message = `PredictMarket: Your ${directionEmoji} ${prediction.direction} prediction on ${stock.symbol} at $${parseFloat(prediction.entry_price).toFixed(2)} has been recorded! Confidence: ${prediction.confidence}%`;
  
  console.log(`📱 SMS Notification (Mock):`);
  console.log(`   To: ${user.phone}`);
  console.log(`   Message: ${message}`);
  
  // Log to a file for demo purposes
  const fs = require('fs');
  const path = require('path');
  const logsDir = path.join(__dirname, '..', 'logs');
  
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }
  
  const logEntry = {
    timestamp: new Date().toISOString(),
    type: 'SMS',
    to: user.phone,
    message: message,
    userId: user.id,
    predictionId: prediction.id
  };
  
  try {
    fs.appendFileSync(
      path.join(logsDir, 'sms_notifications.log'),
      JSON.stringify(logEntry) + '\n'
    );
  } catch (err) {
    console.error('Failed to log SMS:', err);
  }
  
  return {
    success: true,
    type: 'mock',
    message: 'SMS logged (mock mode)'
  };
}

/**
 * Send all notifications for a new prediction
 */
async function notifyPredictionCreated(user, stock, prediction) {
  const results = {
    email: null,
    sms: null
  };
  
  // Send email notification
  results.email = await sendPredictionEmail(user, stock, prediction);
  
  // Send SMS notification
  results.sms = await sendPredictionSMS(user, stock, prediction);
  
  return results;
}

module.exports = {
  sendPredictionEmail,
  sendPredictionSMS,
  sendPasswordResetEmail,
  notifyPredictionCreated
};
