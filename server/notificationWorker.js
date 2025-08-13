// workers/notificationWorker.js
const OpenAI = require('openai');
const Notification = require('./models/notifications');
const Election = require('./models/electionModel');
const Candidate = require('./models/CandidateModel');
const Voter = require('./models/voterModel');
const dotenv = require('dotenv');

dotenv.config()

const { sendElectionEmail } = require('./utils/emailService');

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Generate AI-powered election update message.
 * @param {object} election
 * @param {number} percent
 * @param {Array} candidates
 */
async function generateMessage(election, percent, candidates) {
  const totalVotes = candidates.reduce((sum, c) => sum + (c.voteCount || 0), 0);

  const candidatesWithPct = candidates
    .map(c => ({
      name: c.fullName,
      votes: c.voteCount || 0,
      pct: totalVotes ? Math.round((c.voteCount / totalVotes) * 10000) / 100 : 0,
    }))
    .sort((a, b) => b.votes - a.votes);

  const prompt = `Write a short (<= 120 words) friendly election update email for voters.
Election: "${election.title}"
Progress: ${percent}%
Total votes so far: ${totalVotes}
Top candidates:
${candidatesWithPct.map(c => `- ${c.name}: ${c.votes} votes (${c.pct}%)`).join('\n')}
Include a short call to action if the election is still open, and mention polls close at ${new Date(
    election.endTime
  ).toUTCString()}.
Tone: concise, engaging.`;

  try {
    const aiResp = await openai.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 180,
    });

    return aiResp.choices?.[0]?.message?.content?.trim();
  } catch (error) {
    console.warn('OpenAI API failed, falling back to plain text summary', error);

    const leader = candidatesWithPct[0];
    return `${election.title} — ${percent}% complete. ${
      leader ? `${leader.name} leads with ${leader.votes} votes (${leader.pct}%).` : 'No votes yet.'
    } Polls close at ${new Date(election.endTime).toUTCString()}. Please remember to cast your vote before then!`;
  }
}

/**
 * Main worker function to process pending notifications
 */
async function processPendingNotifications() {
  const now = new Date();

  const pendingNotifications = await Notification.find({
    sent: false,
    sendAt: { $lte: now },
  })
    .limit(20)
    .exec();

  for (const job of pendingNotifications) {
    try {
      const election = await Election.findById(job.election).exec();
      if (!election) throw new Error('Election not found');

      const candidates = await Candidate.find({ election: job.election }).exec();
      const messageBody = await generateMessage(election, job.percent, candidates);

    const voters = await Voter.find({}, 'email').exec();
    const recipients = voters.map(v => v.email).filter(Boolean);

      if (recipients.length === 0) {
        console.log('No registered voters to notify.');
        continue;
      }

      const subject = `${election.title} — ${job.percent}% update`;

      await sendElectionEmail(recipients, subject, messageBody);

      await Notification.findByIdAndUpdate(job._id, { sent: true, sentAt: now });

      if (job.type === 'ended') {
        await Election.findByIdAndUpdate(job.election, { status: 'completed' });
      }

      console.log(`Notification ${job._id} processed successfully.`);
    } catch (error) {
      console.error(`Failed to process notification ${job._id}:`, error);
      await Notification.findByIdAndUpdate(job._id, {
        $inc: { attempts: 1 },
        lastError: error.message,
      });
    }
  }
}

module.exports = {
  processPendingNotifications,
  generateMessage,
};
