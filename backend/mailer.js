const SibApiV3Sdk = require('sib-api-v3-sdk');
const https = require('https');

const sendEmailViaBrevo = async (to, subject, html) => {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      sender: {
        name: 'AH Coach',
        email: 'no-reply@ahcoach.app'
      },
      to: [
        {
          email: to,
          name: 'User'
        }
      ],
      subject: subject,
      htmlContent: html
    });

    const options = {
      hostname: 'api.brevo.com',
      port: 443,
      path: '/v3/smtp/email',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'api-key': process.env.BREVO_API_KEY
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        if (res.statusCode === 201) {
          try {
            const result = JSON.parse(data);
            resolve({ success: true, messageId: result.messageId });
          } catch (e) {
            resolve({ success: true, messageId: 'sent' });
          }
        } else {
          reject({
            status: res.statusCode,
            message: data,
            headers: res.headers
          });
        }
      });
    });

    req.on('error', (error) => {
      reject(error);
    });

    req.write(postData);
    req.end();
  });
};

const sendEmail = async (to, subject, html) => {
  try {
    const result = await sendEmailViaBrevo(to, subject, html);
    console.log('✓ Email sent successfully via Brevo:', result.messageId);
    return { success: true, messageId: result.messageId };
  } catch (error) {
    console.error('✗ Brevo email error:', error.status || error.code, '-', error.message || error);
    
    // Log details for debugging
    if (error.status === 401 || error.status === 403) {
      console.error('  → Issue: Check if sender email (no-reply@ahcoach.app) is verified in Brevo.');
      console.error('  → Also verify BREVO_API_KEY is correct.');
    }
    
    // Don't crash the server if email fails
    return { success: false, error: error.message || error };
  }
};

module.exports = { sendEmail };
