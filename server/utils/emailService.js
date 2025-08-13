// utils/emailService.js
const sgMail = require('@sendgrid/mail');
const dotenv = require('dotenv');

dotenv.config();

sgMail.setApiKey(process.env.SENDGRID_API_KEY);

// Optional: only log if debugging — not for production
// console.log("API key is:", process.env.SENDGRID_API_KEY);

const sendPasswordEmail = async (toEmail, name, password) => {
  const msg = {
    to: toEmail,
    from: process.env.EMAIL_FROM, // Must be a verified sender in SendGrid
    subject: 'Your Voting App Login Info',
    html: `
      <p>Hello ${name},</p>
      <p>Your password is: <strong>${password}</strong></p>
      <p>Login and change it after first use.</p>
    `
  };

  try {
    await sgMail.send(msg);
    console.log(`Email sent to ${toEmail}`);
  } catch (error) {
    console.error(`Failed to send to ${toEmail}:`, error.response?.body || error.message);
  }
};

// New function to send election update emails in batches
const sendElectionEmail = async (recipients, subject, messageBody) => {
  const batchSize = 100;

  for (let i = 0; i < recipients.length; i += batchSize) {
    const batch = recipients.slice(i, i + batchSize);

    const msg = {
      personalizations: batch.map(email => ({ to: [{ email }] })),
      from: { email: process.env.EMAIL_FROM, name: 'Voting App' },
      subject,
      content: [{ type: 'text/plain', value: messageBody }],
    };

    try {
      await sgMail.send(msg);
      console.log(`Sent election email batch to ${batch.length} recipients.`);
    } catch (error) {
      console.error('SendGrid error sending batch:', error);
      // Optionally add retry logic here
    }
  }
};

module.exports = { sendPasswordEmail, sendElectionEmail };