const axios = require('axios');

// WhatsApp Business API configuration
const WHATSAPP_API_URL = process.env.WHATSAPP_API_URL || 'https://graph.facebook.com/v18.0';
const WHATSAPP_ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const WHATSAPP_PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

// Generate a 6-digit OTP
const generateOTP = () => {
  return Math.floor(100000 + Math.random() * 900000).toString();
};

// Send OTP via WhatsApp
const sendWhatsAppOTP = async (phoneNumber, otp) => {
  console.log(`[DEBUG/TEST] Generated WhatsApp OTP code for ${phoneNumber} is: ${otp}`);
  try {
    // Format phone number (remove + and add country code if needed)
    const formattedPhone = phoneNumber.replace(/^\+/, '');

    const messageData = {
      messaging_product: 'whatsapp',
      to: formattedPhone,
      type: 'text',
      text: {
        body: `Your Fitness Coaching Platform verification code is: ${otp}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this code, please ignore this message.`
      }
    };

    const response = await axios.post(
      `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
      messageData,
      {
        headers: {
          'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
    return {
      success: true,
      messageId: response.data.messages[0].id,
      otp: otp
    };
  } catch (error) {
    console.error('Error sending WhatsApp OTP:', error.response?.data || error.message);

    // If WhatsApp API is not configured, return mock success for development
    if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
      return {
        success: true,
        messageId: 'mock-message-id',
        otp: otp,
        mock: true
      };
    }

    throw new Error('Failed to send WhatsApp OTP');
  }
};

// Send custom WhatsApp message
const sendWhatsAppMessage = async (phoneNumber, message) => {
  try {
    const formattedPhone = phoneNumber.replace(/^\+/, '');

    const messageData = {
      messaging_product: 'whatsapp',
      to: formattedPhone,
      type: 'text',
      text: {
        body: message
      }
    };

    const response = await axios.post(
      `${WHATSAPP_API_URL}/${WHATSAPP_PHONE_NUMBER_ID}/messages`,
      messageData,
      {
        headers: {
          'Authorization': `Bearer ${WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json'
        }
      }
    );
    return {
      success: true,
      messageId: response.data.messages[0].id
    };
  } catch (error) {
    console.error('Error sending WhatsApp message:', error.response?.data || error.message);

    // Mock success for development
    if (!WHATSAPP_ACCESS_TOKEN || !WHATSAPP_PHONE_NUMBER_ID) {
      return {
        success: true,
        messageId: 'mock-message-id',
        mock: true
      };
    }

    throw new Error('Failed to send WhatsApp message');
  }
};

module.exports = {
  generateOTP,
  sendWhatsAppOTP,
  sendWhatsAppMessage
};