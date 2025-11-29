const mongoose = require('mongoose');
console.log('👤 [APPLICANT_MODEL] Initializing MongoDB Applicant model');

const applicantSchema = new mongoose.Schema({
  // Basic Information
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    unique: true
  },
  mobileNo: {
    type: String,
    trim: true,
    default: ''
  },
  gender: {
    type: String,
    required: true,
    enum: ['Male', 'Female', 'Other'],
    default: 'Male'
  },

  // Address Information
  address: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },

  // Family Information
  fatherMotherName: {
    type: String,
    default: ''
  },
  fatherMotherOccupation: {
    type: String,
    default: ''
  },
  guardianOccupationDetails: {
    type: String,
    default: ''
  },

  // Academic Information
  presentInstitute: {
    type: String,
    default: ''
  },
  presentSemester: {
    type: String,
    default: ''
  },
  lastSemesterSGPA: {
    type: Number,
    default: 0
  },
  percentageIn10Plus2: {
    type: Number,
    default: 0
  },
  areasOfTraining: {
    type: String,
    default: ''
  },
  cpf: {
    type: String,
    default: ''
  },
  category: {
    type: String,
    default: ''
  },

  // Application Details
  quotaCategory: {
    type: String,
    enum: ['General', 'Reserved'],
    default: 'General'
  },
  term: {
    type: String,
    enum: ['Summer', 'Winter'],
    default: 'Summer'
  },
  lateApplication: {
    type: Boolean,
    default: false
  },
  status: {
    type: String,
    enum: ['Pending', 'Approved', 'Rejected', 'Shortlisted'],
    default: 'Pending'
  },
  trainingStatus: {
    type: String,
    enum: ['Not Started', 'Joined'],
    default: 'Not Started'
  },
  trainingStartDate: {
    type: Date,
    default: null
  },
  trainingJoinDate: {
    type: Date,
    default: null
  },
  isOngcWard: {
    type: Boolean,
    default: false
  },
  submissionTimestamp: {
    type: Date,
    default: Date.now
  },

  // Mentor Information
  mentorName: {
    type: String,
    default: ''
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

  // Approval Information
  autoApproved: {
    type: Boolean,
    default: false
  },
  manuallyApproved: {
    type: Boolean,
    default: false
  },
  approvalReason: {
    type: String,
    default: ''
  },

  // Email Tracking
  emailsSent: [{
    type: String,
    default: []
  }],

  // Additional Fields
  age: {
    type: Number,
    default: 0
  },
  phone: {
    type: String,
    default: ''
  },
  location: {
    type: String,
    default: ''
  },

  // System Fields
  registrationNumber: {
    type: String,
    default: ''
  },
  appliedFor: {
    type: String,
    default: 'Internship'
  },
  uploadDate: {
    type: Date,
    default: Date.now
  },
  processedBy: {
    type: String,
    default: 'system'
  },

  // Shortlist Information
  shortlisted: {
    isShortlisted: {
      type: Boolean,
      default: false
    },
    shortlistedBy: {
      type: String,
      default: null
    },
    shortlistedAt: {
      type: Date,
      default: null
    },
    shortlistReason: {
      type: String,
      default: null
    },
    shortlistNotes: {
      type: String,
      default: null
    }
  },

  // Approval Information
  approved: {
    isApproved: {
      type: Boolean,
      default: false
    },
    approvedBy: {
      type: String,
      default: null
    },
    approvedAt: {
      type: Date,
      default: null
    },
    approvalReason: {
      type: String,
      default: null
    },
    approvalNotes: {
      type: String,
      default: null
    },
    offerLetterSent: {
      type: Boolean,
      default: false
    },
    offerLetterSentAt: {
      type: Date,
      default: null
    }
  },

  // Documents
  documents: {
    resume: {
      type: String,
      default: null
    },
    photo: {
      type: String,
      default: null
    },
    certificates: {
      type: [String],
      default: []
    }
  }
}, {
  timestamps: true
});

// Indexes for better performance
applicantSchema.index({ email: 1 }, { unique: true });
applicantSchema.index({ cpf: 1 });
applicantSchema.index({ status: 1 });
applicantSchema.index({ term: 1 });
applicantSchema.index({ quotaCategory: 1 });
applicantSchema.index({ autoApproved: 1 });
applicantSchema.index({ isOngcWard: 1 });
applicantSchema.index({ trainingStatus: 1 });
applicantSchema.index({ createdAt: -1 });

// Auto-approval logic - ONLY FOR ONGC WARDS
applicantSchema.methods.checkAutoApproval = function() {
  const ongcKeywords = [
    'ongc',
    'oil and natural gas',
    'oil & natural gas corporation',
    'तेल एवं प्राकृतिक गैस निगम',
    'ongc ltd',
    'o.n.g.c'
  ];

  const occupation = (this.fatherMotherOccupation || '').toLowerCase();
  const guardianDetails = (this.guardianOccupationDetails || '').toLowerCase();

  return ongcKeywords.some(keyword => 
    occupation.includes(keyword) || guardianDetails.includes(keyword)
  );
};

// Add after the instance methods
applicantSchema.statics.bulkAutoApprove = async function(applicants) {
  const processedApplicants = applicants.map(applicant => {
    const doc = new this(applicant);
    const isONGCWard = doc.checkAutoApproval();
    doc.isOngcWard = isONGCWard;
    
    if (isONGCWard) {
      doc.status = 'Approved';
      doc.approved = {
        isApproved: true,
        approvedBy: 'system',
        approvedAt: new Date(),
        approvalReason: 'ONGC Employee Ward - Auto Approved',
        approvalNotes: 'Automatically approved as ONGC employee ward',
        offerLetterSent: false,
        offerLetterSentAt: null
      };
      doc.autoApproved = true;
      doc.emailsSent = ['auto_approval_notification'];
    }
    
    return doc;
  });

  return await this.insertMany(processedApplicants);
};

applicantSchema.methods.markAsRejected = async function(rejectedBy, reason) {
  this.status = 'Rejected';
  this.manuallyApproved = false;
  this.autoApproved = false;
  // clear approved block
  this.approved = {
    isApproved: false,
    approvedBy: null,
    approvedAt: null,
    approvalReason: null,
    approvalNotes: null,
    offerLetterSent: false,
    offerLetterSentAt: null
  };
  this.approvalReason = reason || 'Manually rejected';
  // return saved document
  return await this.save();
};

applicantSchema.methods.markAsApproved = async function(approvedBy, reason, notes) {
  this.status = 'Approved';
  this.manuallyApproved = true;
  this.autoApproved = false;
  this.approved = {
    isApproved: true,
    approvedBy: approvedBy || 'system',
    approvedAt: new Date(),
    approvalReason: reason || 'Approved',
    approvalNotes: notes || null,
    offerLetterSent: this.approved?.offerLetterSent || false,
    offerLetterSentAt: this.approved?.offerLetterSentAt || null
  };

  if (!Array.isArray(this.emailsSent)) this.emailsSent = [];
  this.emailsSent.push('manual_approval_notification');

  return await this.save();
};

applicantSchema.methods.markAsShortlisted = async function(shortlistedBy, reason, notes) {
  // set status to Shortlisted and clear approval flags so it won't appear as approved (if UI checks approved)
  this.status = 'Shortlisted';
  this.shortlisted.isShortlisted = true;
  this.shortlisted.shortlistedBy = shortlistedBy || null;
  this.shortlisted.shortlistReason = reason || null;
  this.shortlisted.shortlistNotes = notes || null;
  this.shortlisted.shortlistedAt = new Date();

  // clear approved flags so approved lists that rely on approved.isApproved stop showing this candidate
  this.approved = {
    isApproved: false,
    approvedBy: null,
    approvedAt: null,
    approvalReason: null,
    approvalNotes: null,
    offerLetterSent: false,
    offerLetterSentAt: null
  };
  this.manuallyApproved = false;
  this.autoApproved = false;

  if (!Array.isArray(this.emailsSent)) this.emailsSent = [];
  this.emailsSent.push('shortlist_notification');

  return await this.save();
};

// Pre-save middleware for auto-approval (only for NEW documents)
applicantSchema.pre('save', async function(next) {
  try {
    // Only auto-approve on new documents to avoid overwriting later manual changes
    if (this.isNew) {
      const isONGCWard = this.checkAutoApproval();
      if (isONGCWard) {
        this.isOngcWard = true;
        this.status = 'Approved';
        this.approved = {
          isApproved: true,
          approvedBy: 'system',
          approvedAt: new Date(),
          approvalReason: 'ONGC Employee Ward - Auto Approved',
          approvalNotes: 'Automatically approved as ONGC employee ward',
          offerLetterSent: false,
          offerLetterSentAt: null
        };
        this.autoApproved = true;
        this.manuallyApproved = false;
        if (!Array.isArray(this.emailsSent)) this.emailsSent = [];
        this.emailsSent.push('auto_approval_notification');
      }
    }

    if (this.isModified('trainingStatus')) {
      if (this.trainingStatus === 'Not Started') {
        this.trainingStartDate = null;
        this.trainingJoinDate = null;
      } else if (this.trainingStatus === 'Joined') {
        if (!this.trainingStartDate) {
          this.trainingStartDate = new Date();
        }
        if (!this.trainingJoinDate) {
          this.trainingJoinDate = new Date();
        }
      }
    }
    next();
  } catch (error) {
    next(error);
  }
});
console.log('✅ [APPLICANT_MODEL] Applicant model defined with ONGC ward auto-approval logic');
module.exports = mongoose.model('Applicant', applicantSchema);
