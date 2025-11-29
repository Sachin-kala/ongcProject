
const express = require('express');
const router = express.Router();

const mentorFields = [
  'mentorName',
  'mentorDesignation',
  'mentorSection',
  'mentorLocation',
  'mentorEmail',
  'mentorMobileNo',
  'mentorCpf'
];

const buildMentorPayload = (body = {}) => {
  const mentorPayload = {};
  mentorFields.forEach((field) => {
    if (body[field] !== undefined) {
      mentorPayload[field] = body[field] || '';
    }
  });
  return mentorPayload;
};
const { authenticateToken, requireRole } = require('./auth');
const Applicant = require('../models/Applicant');
const { createEmailTransporter } = require('../index');

console.log('👥 [APPLICANTS_ROUTES] Initializing applicant routes');

// Get all applicants (with optional filters)
router.get('/', authenticateToken, requireRole(['admin', 'hr_manager', 'viewer']), async (req, res) => {
  try {
    console.log('[APPLICANTS] Getting applicants with filters:', req.query);

    const filters = {};
    if (req.query.status) filters.status = req.query.status;
    if (req.query.trainingStatus) filters.trainingStatus = req.query.trainingStatus;
    if (req.query.autoApproved !== undefined) filters.autoApproved = req.query.autoApproved == 'true';
    if (req.query.isOngcWard !== undefined) filters.isOngcWard = req.query.isOngcWard == 'true';
    if (req.query.term) filters.term = req.query.term;
    if (req.query.quotaCategory) filters.quotaCategory = req.query.quotaCategory;

    const applicants = await Applicant.find(filters).sort({ createdAt: -1 });
    res.json({ success: true, data: applicants });
  } catch (error) {
    console.error('[APPLICANTS] Error getting applicants:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch applicants', error: error.message });
  }
});
// Get pending applicants
router.get('/pending', authenticateToken, requireRole(['admin', 'hr_manager', 'viewer']), async (req, res) => {
  try {
    console.log('📋 [APPLICANTS] Getting pending applicants');
    const applicants = await Applicant.find({ status: 'Pending' }).sort({ createdAt: -1 });
    console.log(`✅ [APPLICANTS] Found ${applicants.length} pending applicants`);
    res.json({
      success: true,
      data: applicants
    });
  } catch (error) {
    console.error('❌ [APPLICANTS] Error getting pending applicants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch pending applicants',
      error: error.message
    });
  }
});

// Get shortlisted applicants
router.get('/shortlisted', authenticateToken, requireRole(['admin', 'hr_manager', 'viewer']), async (req, res) => {
  try {
    console.log('📋 [APPLICANTS] Getting shortlisted applicants');
    const applicants = await Applicant.find({ status: 'Shortlisted' }).sort({ createdAt: -1 });
    console.log(`✅ [APPLICANTS] Found ${applicants.length} shortlisted applicants`);
    res.json({
      success: true,
      data: applicants
    });
  } catch (error) {
    console.error('❌ [APPLICANTS] Error getting shortlisted applicants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch shortlisted applicants',
      error: error.message
    });
  }
});

// Get approved applicants
router.get('/approved', authenticateToken, requireRole(['admin', 'hr_manager', 'viewer']), async (req, res) => {
  try {
    console.log('📋 [APPLICANTS] Getting approved applicants');
    const applicants = await Applicant.find({ status: 'Approved' }).sort({ createdAt: -1 });
    console.log(`✅ [APPLICANTS] Found ${applicants.length} approved applicants`);
    res.json({
      success: true,
      data: applicants
    });
  } catch (error) {
    console.error('❌ [APPLICANTS] Error getting approved applicants:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch approved applicants',
      error: error.message
    });
  }
});

// Bulk insert applicants
router.post('/bulk', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    console.log('📋 [APPLICANTS] Bulk inserting applicants');
    const applicantsData = req.body;

    if (!Array.isArray(applicantsData)) {
      return res.status(400).json({
        success: false,
        message: 'Expected an array of applicants'
      });
    }

    // Clean and validate each applicant
    const cleanedApplicants = applicantsData.map(applicant => {
      // Clean gender
      let cleanedGender = applicant.gender || 'Male';
      const genderLower = cleanedGender.toLowerCase();

      if (genderLower.includes('पुरुष') || genderLower.includes('male') || genderLower.includes('पुरुष/male')) {
        cleanedGender = 'Male';
      } else if (genderLower.includes('महिला') || genderLower.includes('female') || genderLower.includes('महिला/female')) {
        cleanedGender = 'Female';
      } else if (genderLower.includes('अन्य') || genderLower.includes('other')) {
        cleanedGender = 'Other';
      }

      // Clean address
      let cleanedAddress = applicant.address || '';
      if (typeof cleanedAddress === 'object') {
        const addr = cleanedAddress;
        cleanedAddress = `${addr.street || ''}, ${addr.city || ''}, ${addr.state || ''} - ${addr.pincode || ''}, ${addr.country || ''}`.trim().replace(/^,\s*|\s*,/g, '');
      }

      // Check for ONGC ward status
      const isONGCWard = 
        (applicant.fatherMotherOccupation || '').toLowerCase().includes('ongc') ||
        (applicant.fatherMotherOccupation || '').toLowerCase().includes('oil and natural gas') ||
        (applicant.guardianOccupationDetails || '').toLowerCase().includes('ongc') ||
        (applicant.guardianOccupationDetails || '').toLowerCase().includes('oil and natural gas');

      const normalizedTrainingStatus = applicant.trainingStatus === 'Joined' ? 'Joined' : 'Not Started';

      // Create cleaned applicant object with auto-approval if ONGC ward
      const cleanedApplicant = {
        name: applicant.name || '',
        email: applicant.email || '',
        mobileNo: applicant.mobileNo || applicant.phone || '',
        gender: cleanedGender,
        address: cleanedAddress,
        fatherMotherName: applicant.fatherMotherName || '',
        fatherMotherOccupation: applicant.fatherMotherOccupation || '',
        guardianOccupationDetails: applicant.guardianOccupationDetails || '',
        presentInstitute: applicant.presentInstitute || applicant.education?.institution || '',
        areasOfTraining: applicant.areasOfTraining || applicant.appliedFor || '',
        presentSemester: applicant.presentSemester || '',
        lastSemesterSGPA: applicant.lastSemesterSGPA || applicant.education?.cgpa || 0,
        percentageIn10Plus2: applicant.percentageIn10Plus2 || applicant.education?.percentage || 0,
        cpf: applicant.cpf || '',
        category: applicant.category || '',
        quotaCategory: applicant.quotaCategory || 'General',
        term: applicant.term || 'Summer',
        lateApplication: applicant.lateApplication || false,
        status: isONGCWard ? 'Approved' : 'Pending',
        submissionTimestamp: applicant.submissionTimestamp || new Date(),
        age: applicant.age || 0,
        phone: applicant.phone || '',
        location: applicant.location || '',
        registrationNumber: applicant.registrationNumber || `APP-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        appliedFor: applicant.appliedFor || 'Internship',
        uploadDate: new Date(),
        processedBy: req.user?.email || 'system',
        autoApproved: isONGCWard,
        isOngcWard: isONGCWard,
        trainingStatus: normalizedTrainingStatus,
        trainingStartDate: normalizedTrainingStatus === 'Joined' ? (applicant.trainingStartDate || new Date()) : null,
        trainingJoinDate: normalizedTrainingStatus === 'Joined' ? (applicant.trainingJoinDate || new Date()) : null,
        approved: isONGCWard ? {
          isApproved: true,
          approvedBy: 'system',
          approvedAt: new Date(),
          approvalReason: 'Auto-approved - ONGC Ward',
          approvalNotes: 'Automatically approved as applicant is an ONGC employee ward',
          offerLetterSent: false,
          offerLetterSentAt: null
        } : null,
        emailsSent: isONGCWard ? ['auto_approval_notification'] : []
      };

      return cleanedApplicant;
    });

    // Validate each applicant
    for (const applicant of cleanedApplicants) {
      if (!applicant.email || !applicant.name) {
        return res.status(400).json({
          success: false,
          message: 'Each applicant must have an email and name'
        });
      }
    }

    // Insert all applicants
    const result = await Applicant.insertMany(cleanedApplicants, { ordered: false });
    
    // Count auto-approved applicants
    const autoApprovedCount = result.filter(app => app.autoApproved).length;
    
    console.log(`✅ [APPLICANTS] Inserted ${result.length} applicants`);
    console.log(`✅ [APPLICANTS] ${autoApprovedCount} ONGC ward applicants auto-approved`);

    // Send notifications for auto-approved applicants
    const autoApprovedApplicants = result.filter(app => app.autoApproved);
    if (autoApprovedApplicants.length > 0) {
      console.log('📧 [APPLICANTS] Sending auto-approval notifications');
      // You can implement email notifications here
    }

    res.json({
      success: true,
      message: `Applicants saved successfully. ${autoApprovedCount} ONGC ward applicants auto-approved.`,
      data: result,
      autoApprovedCount: autoApprovedCount
    });
  } catch (error) {
    console.error('❌ [APPLICANTS] Error saving applicants:', error);

    // Handle duplicate key errors gracefully
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: 'Duplicate applicant found (email already exists)',
        error: error.message
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to save applicants',
      error: error.message
    });
  }
});
// Approve an applicant
router.post('/approve/:id', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { approvedBy, reason, notes } = req.body;
    const applicant = await Applicant.findById(id);
    if (!applicant) return res.status(404).json({ success: false, message: 'Applicant not found' });

    const updated = await applicant.markAsApproved(approvedBy, reason, notes);
    return res.json({ success: true, message: 'Applicant approved successfully', data: updated });
  } catch (error) {
    console.error('❌ [APPROVE] Error approving applicant:', error);
    res.status(500).json({ success: false, message: 'Failed to approve applicant', error: error.message });
  }
});

// Reject an applicant
router.patch('/:id/reject', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectedBy, reason } = req.body;
    const applicant = await Applicant.findById(id);
    if (!applicant) return res.status(404).json({ success: false, message: 'Applicant not found' });

    const updated = await applicant.markAsRejected(rejectedBy, reason);
    return res.json({ success: true, message: 'Applicant rejected successfully', data: updated });
  } catch (error) {
    console.error('❌ [REJECT] Error rejecting applicant:', error);
    res.status(500).json({ success: false, message: 'Failed to reject applicant', error: error.message });
  }
});

// Shortlist an applicant
router.post('/shortlist/:id', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { reason, notes } = req.body;
    const shortlistedBy = req.user.email;
    const applicant = await Applicant.findById(id);
    if (!applicant) return res.status(404).json({ success: false, message: 'Applicant not found' });

    const updated = await applicant.markAsShortlisted(shortlistedBy, reason, notes);
    return res.json({ success: true, message: 'Applicant shortlisted successfully', data: updated });
  } catch (error) {
    console.error('❌ [SHORTLIST] Error shortlisting applicant:', error);
    res.status(500).json({ success: false, message: 'Failed to shortlist applicant', error: error.message });
  }
});

// Bulk approve
router.post('/bulk-approve', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { applicantIds, approvedBy, reason } = req.body;
    const updatedApplicants = [];
    const errors = [];

    for (const id of applicantIds) {
      try {
        const applicant = await Applicant.findById(id);
        if (!applicant) { errors.push(`Applicant ${id} not found`); continue; }
        const updated = await applicant.markAsApproved(approvedBy, reason, 'Bulk approved');
        updatedApplicants.push(updated);
      } catch (err) {
        errors.push(`Failed to approve ${id}: ${err.message}`);
      }
    }

    return res.json({ success: true, message: `Successfully approved ${updatedApplicants.length} applicants`, data: updatedApplicants, errors: errors.length ? errors : undefined });
  } catch (error) {
    console.error('❌ [BULK_APPROVE] Error bulk approving applicants:', error);
    res.status(500).json({ success: false, message: 'Failed to bulk approve applicants', error: error.message });
  }
});

// Bulk reject (similar treatment)
router.patch('/bulk-reject', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { applicantIds, rejectedBy, reason } = req.body;
    const updatedApplicants = [];
    const errors = [];

    for (const id of applicantIds) {
      try {
        const applicant = await Applicant.findById(id);
        if (!applicant) { errors.push(`Applicant ${id} not found`); continue; }
        const updated = await applicant.markAsRejected(rejectedBy, reason);
        updatedApplicants.push(updated);
      } catch (err) {
        errors.push(`Failed to reject ${id}: ${err.message}`);
      }
    }

    return res.json({ success: true, message: `Successfully rejected ${updatedApplicants.length} applicants`, data: updatedApplicants, errors: errors.length ? errors : undefined });
  } catch (error) {
    console.error('❌ [BULK_REJECT] Error bulk rejecting applicants:', error);
    res.status(500).json({ success: false, message: 'Failed to bulk reject applicants', error: error.message });
  }
});

// Bulk update mentor details
router.patch('/bulk/mentor', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { applicantIds, mentor } = req.body;

    if (!Array.isArray(applicantIds) || applicantIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Applicant IDs are required to assign mentor details'
      });
    }

    const mentorPayload = buildMentorPayload(mentor);
    if (Object.keys(mentorPayload).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No mentor details provided'
      });
    }

    const updatedApplicants = [];
    const errors = [];

    for (const id of applicantIds) {
      try {
        const applicant = await Applicant.findById(id);
        if (!applicant) { errors.push(`Applicant ${id} not found`); continue; }

        Object.assign(applicant, mentorPayload);
        if (mentorPayload.mentorName) {
          applicant.mentorDetailsAvailable = 'Yes';
        }
        applicant.updatedAt = new Date();
        await applicant.save();
        updatedApplicants.push(applicant);
      } catch (err) {
        errors.push(`Failed to update mentor for ${id}: ${err.message}`);
      }
    }

    return res.json({
      success: true,
      message: `Mentor details updated for ${updatedApplicants.length} applicant(s)`,
      data: updatedApplicants,
      errors: errors.length ? errors : undefined
    });
  } catch (error) {
    console.error('�?O [BULK_MENTOR] Error updating mentor details:', error);
    res.status(500).json({ success: false, message: 'Failed to update mentor details', error: error.message });
  }
});

// Update mentor details for a single applicant
router.patch('/:id/mentor', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const mentorPayload = buildMentorPayload(req.body);

    if (Object.keys(mentorPayload).length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No mentor details provided'
      });
    }

    const applicant = await Applicant.findById(id);
    if (!applicant) {
      return res.status(404).json({
        success: false,
        message: 'Applicant not found'
      });
    }

    Object.assign(applicant, mentorPayload);
    if (mentorPayload.mentorName) {
      applicant.mentorDetailsAvailable = 'Yes';
    }
    applicant.updatedAt = new Date();
    await applicant.save();

    return res.json({
      success: true,
      message: 'Mentor details updated successfully',
      data: applicant
    });
  } catch (error) {
    console.error('�?O [MENTOR_UPDATE] Error updating mentor details:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update mentor details',
      error: error.message
    });
  }
});

// Update training status
router.patch('/:id/training-status', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    const { trainingStatus, startedAt, joinedAt } = req.body;
    const validStatuses = ['Not Started', 'Joined'];

    if (!trainingStatus || !validStatuses.includes(trainingStatus)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid training status provided'
      });
    }

    const applicant = await Applicant.findById(id);
    if (!applicant) {
      return res.status(404).json({
        success: false,
        message: 'Applicant not found'
      });
    }

    const parseDate = (value) => {
      if (!value) return null;
      const dateValue = new Date(value);
      return isNaN(dateValue.getTime()) ? null : dateValue;
    };

    const updatePayload = { trainingStatus };

    if (trainingStatus === 'Not Started') {
      updatePayload.trainingStartDate = null;
      updatePayload.trainingJoinDate = null;
    } else if (trainingStatus === 'Joined') {
      updatePayload.trainingStartDate = parseDate(startedAt) || applicant.trainingStartDate || new Date();
      updatePayload.trainingJoinDate = parseDate(joinedAt) || new Date();
    }

    const updatedApplicant = await Applicant.findByIdAndUpdate(
      id,
      updatePayload,
      { new: true }
    );

    return res.json({
      success: true,
      message: 'Training status updated successfully',
      data: updatedApplicant
    });
  } catch (error) {
    console.error('�?O [TRAINING_STATUS] Error updating training status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update training status',
      error: error.message
    });
  }
});

// Remove from approved list
router.patch('/:id/remove-approval', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { id } = req.params;
    console.log('📋 [REMOVE_APPROVAL] Removing approval for applicant:', id);

    const applicant = await Applicant.findById(id);
    if (!applicant) {
      console.log('❌ [REMOVE_APPROVAL] Applicant not found');
      return res.status(404).json({
        success: false,
        message: 'Applicant not found'
      });
    }

    if (applicant.status !== 'Approved') {
      console.log('❌ [REMOVE_APPROVAL] Applicant is not approved');
      return res.status(400).json({
        success: false,
        message: 'Applicant is not approved'
      });
    }

    applicant.status = 'Pending';
    applicant.manuallyApproved = false;
    applicant.autoApproved = false;
    applicant.approvalReason = '';
    applicant.updatedAt = new Date();
    await applicant.save();

    console.log('✅ [REMOVE_APPROVAL] Approval removed successfully');
    res.json({
      success: true,
      message: 'Applicant removed from approved list successfully',
      data: applicant
    });
  } catch (error) {
    console.error('❌ [REMOVE_APPROVAL] Error removing approval:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to remove approval',
      error: error.message
    });
  }
});

console.log('✅ [APPLICANTS_ROUTES] Applicant routes defined');
module.exports = router;
