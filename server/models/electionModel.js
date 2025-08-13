const {Schema, model, Types} = require("mongoose")

const electionSchema = new Schema({
    title: { type: String, required: true },
    thumbnail: { type: String, required: true },
    description: { type: String, required: true },
    candidates: [{ type: Types.ObjectId, required: true, ref: "Candidate" }],
    voters: [{ type: Types.ObjectId, required: true, ref: "Voter" }],
    durationMinutes: { type: Number, required: true }, 
    startTime: { type: Date, required: true },
    endTime: { type: Date },
    status: { type: String, enum: ["scheduled", "ongoing", "completed"], default: "ongoing" },
    updatePercentages: { type: [Number], default: [25, 50, 75] }
}, {timestamps: true});

// This middleware runs right BEFORE saving an Election document
//altering the "class" to talk to the child instances(documents)
electionSchema.pre("save", function(next) {

  //Automatically set endTime if it’s not already set
  // startTime.getTime() returns milliseconds, so we add (durationMinutes * 60 * 1000)
  if (!this.endTime) {
    this.endTime = new Date(
      this.startTime.getTime() + this.durationMinutes * 60 * 1000
    );
  }

  //Set election status automatically
  // - If current time >= endTime → completed
  // - Else → ongoing
  if (this.endTime <= Date.now()) {
    this.status = "completed";
  } else {
    this.status = "ongoing";
  }

  //Tell Mongoose we're done and it can proceed with saving
  next();
});

module.exports = model("Election", electionSchema);