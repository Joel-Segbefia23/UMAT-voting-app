const {Schema, model, Types} = require("mongoose")


const voterSchema = new Schema({
    fullName: {type: String, required: true},
    studentId: {type: String, required: true, unique: true},
    email: {type: String, required: true, unique: true},
    password: {type: String, required: true},
    emailSent: {type: Boolean, default: false},
    votedElections: [{type: Types.ObjectId, required: true, ref: "Election"}],
    isAdmin: {type: Boolean, default: false}
}, {timestamps: true})

module.exports = model('Voter', voterSchema);


