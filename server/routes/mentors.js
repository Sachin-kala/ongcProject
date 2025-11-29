const express = require('express');
const router = express.Router();

const { authenticateToken, requireRole } = require('./auth');
const Mentor = require('../models/Mentor');
const multer = require('multer');
const XLSX = require('xlsx');

const upload = multer({ storage: multer.memoryStorage() });

// List mentors
router.get('/', authenticateToken, requireRole(['admin', 'hr_manager', 'viewer']), async (_req, res) => {
  try {
    const mentors = await Mentor.find().sort({ mentorName: 1 });
    res.json({ success: true, data: mentors });
  } catch (error) {
    console.error('[MENTORS] Error fetching mentors:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch mentors', error: error.message });
  }
});

// Create mentor
router.post('/', authenticateToken, requireRole(['admin', 'hr_manager']), async (req, res) => {
  try {
    const { mentorName, mentorDesignation, mentorSection, mentorLocation, mentorEmail, mentorMobileNo, mentorCpf } = req.body || {};
    if (!mentorName) {
      return res.status(400).json({ success: false, message: 'Mentor name is required' });
    }

    const mentor = await Mentor.create({
      mentorName,
      mentorDesignation: mentorDesignation || '',
      mentorSection: mentorSection || '',
      mentorLocation: mentorLocation || '',
      mentorEmail: mentorEmail || '',
      mentorMobileNo: mentorMobileNo || '',
      mentorCpf: mentorCpf || ''
    });

    res.status(201).json({ success: true, data: mentor });
  } catch (error) {
    console.error('[MENTORS] Error creating mentor:', error);
    res.status(500).json({ success: false, message: 'Failed to create mentor', error: error.message });
  }
});

// Bulk upload mentors via Excel/CSV
router.post('/upload', authenticateToken, requireRole(['admin', 'hr_manager']), upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded' });
    }

    const workbook = XLSX.read(req.file.buffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const sheet = workbook.Sheets[sheetName];
    const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

    const normalize = (row, keys) => {
      for (const key of keys) {
        if (row[key] !== undefined) return String(row[key]).trim();
      }
      return '';
    };

    const ops = [];
    let processed = 0;
    let skipped = 0;

    rows.forEach((row) => {
      const mentorName = normalize(row, ['Mentor Name', 'Name', 'mentorName']);
      if (!mentorName) {
        skipped += 1;
        return;
      }

      const mentorDesignation = normalize(row, ['Designation', 'mentorDesignation']);
      const mentorSection = normalize(row, ['Discipline', 'Section', 'mentorSection']);
      const mentorLocation = normalize(row, ['Location', 'Office Location', 'mentorLocation']);
      const mentorEmail = normalize(row, ['Email', 'mentorEmail']);
      const mentorMobileNo = normalize(row, ['Mobile', 'Phone', 'Mobile No.', 'mentorMobileNo']);
      const mentorCpf = normalize(row, ['CPF No.', 'CPF', 'mentorCpf']);

      const doc = {
        mentorName,
        mentorDesignation,
        mentorSection,
        mentorLocation,
        mentorEmail,
        mentorMobileNo,
        mentorCpf
      };

      ops.push({
        updateOne: {
          filter: {
            mentorName: mentorName,
            mentorEmail: mentorEmail || undefined
          },
          update: { $set: doc },
          upsert: true
        }
      });
      processed += 1;
    });

    if (ops.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid mentor rows found in file' });
    }

    const result = await Mentor.bulkWrite(ops, { ordered: false });
    const upserted = result.upsertedCount || 0;
    const modified = result.modifiedCount || 0;

    const mentors = await Mentor.find().sort({ mentorName: 1 });

    res.json({
      success: true,
      message: `Processed ${processed} rows (${upserted} new, ${modified} updated, ${skipped} skipped)`,
      data: mentors,
      summary: { processed, upserted, modified, skipped }
    });
  } catch (error) {
    console.error('[MENTORS] Error uploading mentors:', error);
    res.status(500).json({ success: false, message: 'Failed to upload mentors', error: error.message });
  }
});

module.exports = router;
