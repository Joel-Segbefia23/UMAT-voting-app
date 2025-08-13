const fs = require('fs');
const path = require('path');
const csvParser = require('csv-parser');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const dotenv = require('dotenv');


const { sendPasswordEmail } = require('./utils/emailService'); // -> (to, fullName, plainPassword, studentId)
const Voter = require('./models/voterModel'); 

dotenv.config(); 

const MONGO_URI = process.env.MONGO_URI;
const EMAIL_DELAY_MS = parseInt(process.env.EMAIL_DELAY_MS, 10) || 1000;
const BCRYPT_SALT_ROUNDS = parseInt(process.env.BCRYPT_SALT_ROUNDS, 10) || 12;

// Optional: admin emails list from .env (comma separated)
const adminEmails = (process.env.ADMIN_EMAILS || '')
  .split(',')
  .map(s => s.trim().toLowerCase())
  .filter(Boolean); //clearing the array so that truthy values remain.

// --------------------------------------------------------
// Helper: generate a reasonably strong random password
function generateRandomPassword(length = 12) {
  const upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const lower = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const symbols = '!@#$%&*-_,.?';
  const all = upper + lower + digits + symbols;

  // ensure at least one of each category
  let pw = '';
  pw += upper[Math.floor(Math.random() * upper.length)];
  pw += lower[Math.floor(Math.random() * lower.length)];
  pw += digits[Math.floor(Math.random() * digits.length)];
  pw += symbols[Math.floor(Math.random() * symbols.length)];

  for (let i = pw.length; i < length; i++) {
    pw += all[Math.floor(Math.random() * all.length)];
  }
  // shuffle
  return pw.split('').sort(() => Math.random() - 0.5).join('');
}

// --------------------------------------------------------
// Connect to MongoDB (Mongoose)
mongoose
  .connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => {
    console.error('MongoDB connection error:', err.message);
    process.exit(1); //exit with failure.
  });

// Utility: checks whether the Voter schema has an 'email_sent' field
const canTrackEmailSent = Boolean(Voter.schema.path('email_sent'));

// --------------------------------------------------------
// Read CSV rows into an array (normalizes headers)
// Note: adjust csvFilePath if needed (relative to this script)
const csvFilePath = path.join(__dirname, 'dummy.csv');

async function readCsv() {
  return new Promise((resolve, reject) => {
    const rows = [];

    fs.createReadStream(csvFilePath)
      .pipe(csvParser({
        // normalize headers to lower_snake_case: "Full Name" -> "full_name"
        mapHeaders: ({ header }) =>
          header.trim().toLowerCase().replace(/[\s\-]+/g, '_')
      }))
      .on('data', row => rows.push(row))
      .on('end', () => resolve(rows))
      .on('error', reject);
  });
}

// --------------------------------------------------------
// Main importer
async function importStudents() {
  try {
    const rows = await readCsv();
    console.log(`${rows.length} rows found in ${csvFilePath}`);


    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i];

      // Normalize/accept multiple possible header names
      const fullName = (raw.full_name || raw.fullname || raw.name || '').toString().trim();
      const email = (raw.email || raw.Email || '').toString().trim().toLowerCase();
      const studentId = (raw.student_id || raw.studentId || raw.index_number || raw.id || '').toString().trim();

      // Basic validation
      if (!fullName || !email || !studentId) {
        console.warn(`Row ${i + 1} missing required fields — skipped`, raw);
        continue; //onto the next iteration
      }

      // If this email belongs to an admin list, mark isAdmin true
      const isAdmin = adminEmails.includes(email);

      // Check if a voter with the same email or studentId already exists
      const existing = await Voter.findOne({ $or: [{ email }, { studentId }] }).exec();
      if (existing) {
        console.log(`Skipping duplicate: ${email} (or studentId ${studentId})`);
        continue; //loops only: onto the next iteration
      }

      // Create password and hash it (bcrypt)
      const plainPassword = generateRandomPassword(12);
      const hashedPassword = await bcrypt.hash(plainPassword, BCRYPT_SALT_ROUNDS);

      // Build new document using the Mongoose model
      const voterDoc = new Voter({
        fullName,
        studentId,
        email,
        password: hashedPassword,
        votedElections: [],    // initially empty
        isAdmin
        // if you have email_sent in your schema you could set it to false here
      });

      try {
        // Save to MongoDB (this issues an INSERT-like operation)
        const saved = await voterDoc.save();
        console.log(`Saved voter: ${fullName} <${email}> (id: ${saved._id})`);

        // Send password email (uses your SendGrid helper)
        // NOTE: sendPasswordEmail should be a function that accepts (to, fullName, password, studentId)
        try {
          await sendPasswordEmail(email, fullName, plainPassword, studentId);
          console.log(`Email sent to ${email}`);

          // Optionally mark email_sent if your schema supports it
          if (canTrackEmailSent) {
            await Voter.updateOne({ _id: saved._id }, { $set: { email_sent: true } });
          }
        } catch (emailErr) {
          console.error(`Failed to send email to ${email}:`, emailErr.message || emailErr);
        }


      } catch (saveErr) {
        // Handle duplicate key error or validation errors
        if (saveErr.code === 11000) {
          console.warn(`Duplicate key error for ${email} or ${studentId} — skipped`);
        } else {
          console.error(`Error saving ${email}:`, saveErr.message || saveErr);
        }
      }

      // Delay between emails to avoid SendGrid rate limiting
      if (i < rows.length - 1) {
        await new Promise(resolve => setTimeout(resolve, EMAIL_DELAY_MS));
      }
    } // end for loop

    console.log('Import complete');
  } catch (err) {
    console.error('Fatal import error:', err);
  } finally {
    // Close the mongoose connection when done
    await mongoose.connection.close();
    console.log('MongoDB connection closed');
    process.exit(0); //exit after success.
  }
}


importStudents();
