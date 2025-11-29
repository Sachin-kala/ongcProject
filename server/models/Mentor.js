const mongoose = require('mongoose');

const mentorSchema = new mongoose.Schema({
  mentorName: {
    type: String,
    required: true,
    trim: true
  },
  mentorDesignation: {
    type: String,
    default: ''
  },
  mentorSection: {
    type: String,
    default: ''
  },
  mentorLocation: {
    type: String,
    default: ''
  },
  mentorEmail: {
    type: String,
    default: ''
  },
  mentorMobileNo: {
    type: String,
    default: ''
  },
  mentorCpf: {
    type: String,
    default: ''
  }
}, { timestamps: true });

mentorSchema.index({ mentorName: 1, mentorEmail: 1 });

module.exports = mongoose.model('Mentor', mentorSchema);
