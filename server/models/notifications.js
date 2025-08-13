// models/Notification.js
const { Schema, model, Types } = require('mongoose');

const notificationSchema = new Schema({
  election: { type: Types.ObjectId, ref: 'Election', required: true }, // link back to the election
  type: { type: String, enum: ['created','progress','ended','update'], required: true },
  percent: { type: Number, default: 0 },          // 0, 25, 50, 75, 100 etc
  sendAt: { type: Date, required: true },        // when to attempt send
  sent: { type: Boolean, default: false },       // whether send succeeded
  attempts: { type: Number, default: 0 },        // retry count
  lastError: { type: String },                   // store last error for diagnostics
  sentAt: { type: Date },                        // when it was sent
  processing: { type: Boolean, default: false }  // claim flag for worker (atomic update)
}, { timestamps: true });

module.exports = model('Notification', notificationSchema);