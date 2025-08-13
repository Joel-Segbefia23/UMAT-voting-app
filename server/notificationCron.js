// cron/notificationCron.js
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cron = require('node-cron');
const { processPendingNotifications } = require('./notificationWorker');

dotenv.config();

const MONGO_URI = process.env.MONGO_URI;

mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.connection.once('open', () => {
  console.log('MongoDB connected for notification cron job.');

  // Run every minute
  cron.schedule('* * * * *', async () => {
    console.log(`[Cron Job] Running notification worker at ${new Date().toISOString()}`);
    try {
      await processPendingNotifications();
      console.log('[Cron Job] Notification worker finished successfully.');
    } catch (err) {
      console.error('[Cron Job] Notification worker failed:', err);
    }
  });
});

// Handle process termination (SIGINT, e.g., Ctrl+C)
process.on('SIGINT', async () => {
  console.log('Received SIGINT. Closing MongoDB connection...');
  await mongoose.connection.close();
  console.log('MongoDB connection closed due to app termination');
  process.exit(0);
});