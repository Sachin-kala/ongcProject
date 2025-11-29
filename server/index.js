const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const mongoose = require('mongoose');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const morgan = require('morgan');
// const path = require('path');
// const sgMail = require('@sendgrid/mail');



// MongoDB imports
const Applicant = require('./models/Applicant');
const {initializeMongoUsers} = require('./utils/authHelpers');
const {router: authRouter, authenticateToken, requireRole} = require('./routes/auth');

dotenv.config();

// sgMail.setApiKey(process.env.SENDGRID_API_KEY);



const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'"],
            fontSrc: ["'self'"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
    hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true
    }
}));

// Rate limiting (global)
const limiter = rateLimit({
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000,
    message: {
        error: 'Too many requests from this IP, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(limiter);

// Authentication-specific rate limiting (more generous and configurable)
const authLimiter = rateLimit({
    windowMs: parseInt(process.env.AUTH_RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // default 15 min
    max: parseInt(process.env.AUTH_RATE_LIMIT_MAX_REQUESTS) || 50, // default 50 attempts/window
    message: {
        error: 'Too many authentication attempts, please try again later.'
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true, // successful logins don’t count against the limit
});

// Apply limiter only to the login endpoint to avoid blocking verify/profile
app.use('/api/auth/login', authLimiter);

// Compression
app.use(compression());

// Trust proxy (if behind reverse proxy)
if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
}

// Logging
const logFile = process.env.LOG_FILE || './logs/app.log';
const logDir = path.dirname(logFile);

// Create logs directory if it doesn't exist
if (!fs.existsSync(logDir)) {
    fs.mkdirSync(logDir, {recursive: true});
}

const accessLogStream = fs.createWriteStream(logFile, {flags: 'a'});
app.use(morgan('combined', {stream: accessLogStream}));
app.use(morgan('combined')); // Also log to console

// CORS configuration
const corsOptions = {
    origin: process.env.CORS_ORIGIN ?
        process.env.CORS_ORIGIN.split(',') :
        ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
    optionsSuccessStatus: 200
};

app.use(cors({
    origin: '*', // or '*' to allow all origins (not recommended for production)
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));

// Explicitly handle preflight for all routes
app.options('*', cors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({limit: process.env.MAX_FILE_SIZE || '10mb'}));
app.use(express.urlencoded({extended: true, limit: process.env.MAX_FILE_SIZE || '10mb'}));

// Configure multer for file uploads
const upload = multer({
    dest: 'uploads/',
    limits: {
        fileSize: 10 * 1024 * 1024 // 10MB limit
    },
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = [
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'application/vnd.ms-excel',
            'text/csv'
        ];

        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Invalid file type. Only Excel and CSV files are allowed.'));
        }
    }
});

// In-memory storage for development (replace with MongoDB when available)
let users = [
    {
        _id: '1',
        email: 'hr@ongc.co.in',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // password123
        name: 'HR Manager',
        role: 'hr_manager',
        department: 'Human Resources',
        employeeId: 'HR001',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
    },
    {
        _id: '2',
        email: 'admin@ongc.co.in',
        password: '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', // admin123
        name: 'System Administrator',
        role: 'admin',
        department: 'IT',
        employeeId: 'IT001',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date()
    }
];

let applicants = [];
let nextApplicantId = 1;

// Configure Nodemailer transporter
const createEmailTransporter = () => {
    console.log('📧 Configuring email transporter...');
    console.log(`📮 Host: ${process.env.EMAIL_HOST || 'smtp.gmail.com'}`);
    console.log(`🔌 Port: ${process.env.EMAIL_PORT || 587}`);
    console.log(`👤 User: ${process.env.EMAIL_USER || 'Not configured'}`);
    console.log(`🔐 Password: ${process.env.EMAIL_PASS ? '***configured***' : 'Not configured'}`);
    console.log("LMAO1111");
    // Use real email transporter (no more mock for development)
    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT) || 587,
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS,
        },
        tls: {
            rejectUnauthorized: false
        },
        connectionTimeout: parseInt(process.env.EMAIL_CONNECTION_TIMEOUT_MS || '5000'),
        greetingTimeout: parseInt(process.env.EMAIL_GREETING_TIMEOUT_MS || '5000'),
        socketTimeout: parseInt(process.env.EMAIL_SOCKET_TIMEOUT_MS || '10000')
    });
    console.log("LMAO22222");
    console.log('✅ Email transporter configured successfully.');
    return transporter;
};

// Export for use in other route modules (e.g., applicants routes)
module.exports.createEmailTransporter = createEmailTransporter;

// Define Applicant schema
const applicantSchema = new mongoose.Schema({
    submissionTimestamp: Date,
    email: {type: String, required: true, unique: true},
    instructionAcknowledged: String,
    trainingAcknowledgement: String,
    name: {type: String, required: true},
    age: Number,
    gender: String,
    category: String,
    address: String,
    mobileNo: String,
    email2: String,
    fatherMotherName: String,
    fatherMotherOccupation: String,
    presentInstitute: String,
    areasOfTraining: String,
    presentSemester: String,
    lastSemesterSGPA: Number,
    percentageIn10Plus2: Number,
    declaration01: String,
    declaration02: String,
    declaration03: String,
    designation: String,
    cpf: {type: String, required: true},
    section: String,
    location: String,
    mentorMobileNo: String,
    mentorDetailsAvailable: String,
    guardianOccupationDetails: String,
    mentorCPF: String,
    mentorName: String,
    mentorDesignation: String,
    mentorSection: String,
    mentorLocation: String,
    mentorEmail: String,
    preferenceCriteria: String,
    referredBy: String,
    status: {type: String, default: 'Pending'},

    // Computed fields
    term: {type: String, enum: ['Summer', 'Winter']},
    quotaCategory: {type: String, enum: ['General', 'Reserved']},
    lateApplication: {type: Boolean, default: false},
    uploadDate: {type: Date, default: Date.now},
    processedBy: String
});

// MongoDB connection
const connectDB = async () => {
    try {
        const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ongc-internship';
        console.log('🗄️  Connecting to MongoDB...');
        console.log(`📊 URI: ${mongoUri}`);

        await mongoose.connect(mongoUri, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            serverSelectionTimeoutMS: 10000 // 10 second timeout for Atlas
        });
        console.log('✅ Connected to MongoDB successfully');

        // Log MongoDB statistics
        const db = mongoose.connection.db;
        const collections = await db.listCollections().toArray();
        console.log(`📊 MongoDB Collections: ${collections.map(c => c.name).join(', ')}`);

        // Check applicant data
        const applicantCount = await Applicant.countDocuments();
        console.log(`👥 Total Applicants in MongoDB: ${applicantCount}`);

        // Initialize default users
        await initializeMongoUsers();
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error.message);
        throw error; // Let the server startup fail if MongoDB is not available
    }
};


// Note: authenticateToken and requireRole are imported from routes/auth.js
//const fs = require('fs/promises');
//const path = require('path');
const {PDFDocument, StandardFonts, rgb} = require('pdf-lib');
const fontkit = require('@pdf-lib/fontkit');

function cleanText(text) {
    return text.replace(/[\u0900-\u097F\/]+/g, '');
}

const coords = {
    name: [77, 720],
    age: [240, 718],
    reg: [460, 720],
    gender: [90, 698],
    category: [290, 700],
    address: [90, 678],
    mobile: [128, 658],
    email: [330, 658],
    father: [235, 637],
    father_occupation: [290, 618],
    'father-phone': [128, 602],
    course: [295, 508],
    semester: [200, 492],
    cgpa: [245, 478],
    percentage: [500, 478],
    college: [220, 458],
    date: [460, 440], // optional
};
// Authentication routes are handled by authRouter
// Function to fill PDF form with applicant data
const fillPDFForm = async (applicantData, registrationNumber) => {
    try {
        console.log('📄 Filling PDF form with applicant data:', applicantData);
        const templatePath = path.join(__dirname, 'templates', 'template.pdf');
        const fontPath = path.join(__dirname, 'templates', 'NotoSansDevanagari-Regular.ttf');
        // Check if template exists
        if (!fs.existsSync(templatePath)) {
            console.warn('PDF template not found at:', templatePath);
            return null;
        }
        // Read the template PDF
        const templateBytes = fs.readFileSync(templatePath);
        const pdfDoc = await PDFDocument.load(templateBytes);
        const fontBytes = fs.readFileSync(fontPath);
        pdfDoc.registerFontkit(fontkit);
        const customFont = await pdfDoc.embedFont(fontBytes);
        const page = pdfDoc.getPages()[0];
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontSize = 12;
        const setFieldValue = (fieldName, value) => {
            if (value === undefined || value === null) {
                console.warn(`Field "${fieldName}" is undefined or null, skipping.`);
                return;
            }
            try {
                value = cleanText(String(value));
            } catch (e) {
                console.error(`Error cleaning text for field "${fieldName}":`, e);
            }
            const coord = coords[fieldName];
            if (!coord) {
                console.warn(`No coordinates defined for field "${fieldName}"`);
                return;
            }
            const [x, y] = coord;
            const text = value ? String(value).trim() : '';
            page.drawText(text, {
                x,
                y,
                size: fontSize,
                customFont,
                color: rgb(0, 0, 0),
            });
        };
        setFieldValue('name', applicantData.name);
        setFieldValue('email', applicantData.email);
        setFieldValue('mobile', applicantData.mobile);
        setFieldValue('age', applicantData.age);
        setFieldValue('gender', applicantData.gender);
        setFieldValue('category', applicantData.category);
        setFieldValue('address', applicantData.address);
        setFieldValue('father', applicantData.father);
        setFieldValue('father_occupation', applicantData.father_occupation);
        setFieldValue('college', applicantData.college);
        setFieldValue('course', applicantData.course);
        setFieldValue('semester', applicantData.semester);
        setFieldValue('cgpa', applicantData.cgpa);
        setFieldValue('percentage', applicantData.percentage);
        setFieldValue('reg', applicantData.reg);
        const pdfBytes = await pdfDoc.save(); // Returns Uint8Array
        return Buffer.from(pdfBytes); // ✅ Convert to Buffer before returning
    } catch (error) {
        console.error('Error filling PDF form:', error);
        return null;
    }
};

// Email sending endpoint
app.post('/api/send-email', authenticateToken, async (req, res) => {
    try {
        const {to, subject, html, text, attachTemplate, applicantData} = req.body;
        console.log(applicantData);
        console.log('📧 Email sending request received:');
        console.log(`   📮 To: ${to}`);
        console.log(`   📝 Subject: ${subject}`);
        console.log(`   📎 Attach Template: ${attachTemplate ? 'Yes' : 'No'}`);

        // Validate required fields
        if (!to || !subject || (!html && !text)) {
            console.log('❌ Missing required email fields');
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: to, subject, and html/text content'
            });
        }

        // Check if email configuration is available
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            console.log('❌ Email configuration not found');
            return res.status(500).json({
                success: false,
                message: 'Email configuration not found. Please configure EMAIL_USER and EMAIL_PASS in environment variables.'
            });
        }

        // Create transporter
        console.log('🔧 Creating email transporter...');
        const transporter = createEmailTransporter();

        // Email options
        const mailOptions = {
            from: `"ONGC Dehradun - SAIL" <${process.env.EMAIL_USER}>`,
            to: to,
            subject: subject,
            html: html,
            text: text || html?.replace(/<[^>]*>/g, ''), // Strip HTML tags for text version
            attachments: []
        };

        // Add PDF template attachment if requested
        if (attachTemplate) {
            let pdfBuffer = null;
            try {
                const regMatch = html ? html.match(/SAIL-\d{4}-\d{4}/) : null;
                const registrationNumber = regMatch ? regMatch[0] : (req.body.registrationNumber || '');
                const data = applicantData ? {
                    name: applicantData.name,
                    age: applicantData.age,
                    gender: applicantData.gender,
                    category: applicantData.category,
                    reg: registrationNumber,
                    address: applicantData.address,
                    mobile: applicantData.mobileNo,
                    email: applicantData.email,
                    father: applicantData.fatherMotherName,
                    father_occupation: applicantData.fatherMotherOccupation,
                    course: applicantData.areasOfTraining,
                    semester: applicantData.presentSemester,
                    cgpa: applicantData.lastSemesterSGPA,
                    percentage: applicantData.percentageIn10Plus2,
                    college: applicantData.presentInstitute
                } : null;
                if (data) {
                    pdfBuffer = await fillPDFForm(data, registrationNumber);
                    console.log('PDF Buffer type:', typeof pdfBuffer); // Debug
                    console.log('PDF Buffer length:', pdfBuffer.length); // Debug
                }
            } catch (error) {
                console.error('Error creating filled PDF:', error);
            }
            if (pdfBuffer) {
                mailOptions.attachments.push({
                    filename: 'ONGC_Internship_Application_Form_Filled.pdf',
                    content: pdfBuffer, // ✅ Use raw Buffer
                    contentType: 'application/pdf'
                });
            } else {
                const templatePath = path.join(__dirname, 'templates', 'template.pdf');
                try {
                    if (fs.existsSync(templatePath)) {
                        mailOptions.attachments.push({
                            filename: 'ONGC_Internship_Application_Form.pdf',
                            path: templatePath,
                            contentType: 'application/pdf'
                        });
                    } else {
                        console.warn('Template PDF not found at:', templatePath);
                    }
                } catch (attachError) {
                    console.error('Error attaching template:', attachError);
                }
            }
        }

        // Send email (or simulate in development mode)
        let info;
        if (process.env.SIMULATE_EMAIL === 'true' || process.env.EMAIL_USER === 'demo@example.com') {
            console.log('📧 Development mode: Simulating email send (demo credentials)');
            console.log('📝 Simulated email details:');
            console.log('   📮 To:', to);
            console.log('   📝 Subject:', subject);
            console.log('   📋 Content length:', html ? html.length : text.length, 'characters');
            console.log('   📎 Attachments:', mailOptions.attachments.length);
            info = {
                messageId: `dev-${Date.now()}@localhost`,
                accepted: [to],
                rejected: [],
                pending: [],
                response: '250 OK: Email simulated in development mode'
            };
            await new Promise(resolve => setTimeout(resolve, 1000));
            console.log('✅ Email simulation completed successfully');
        } else {
            console.log('📧 Production mode: Sending actual email');
            info = await transporter.sendMail(mailOptions);
            console.log('✅ Email sent:', info.messageId);
        }

        // Persist email-sent state to the applicant so all browsers share the same flag
        if (req.body.emailType && req.body.applicantData && req.body.applicantData._id) {
            try {
                const applicantRecord = await Applicant.findById(req.body.applicantData._id);
                if (applicantRecord) {
                    if (!Array.isArray(applicantRecord.emailsSent)) {
                        applicantRecord.emailsSent = [];
                    }
                    if (!applicantRecord.emailsSent.includes(req.body.emailType)) {
                        applicantRecord.emailsSent.push(req.body.emailType);
                        await applicantRecord.save();
                    }
                }
            } catch (persistError) {
                console.error('Failed to record email-sent flag on applicant:', persistError);
            }
        }

        res.json({
            success: true,
            message: 'Email sent successfully',
            messageId: info.messageId
        });
    } catch (error) {
        console.error('Email sending error:', error);
        let errorMessage = 'Failed to send email';
        if (error.code === 'EAUTH') {
            errorMessage = 'Email authentication failed. Please check your email credentials.';
        } else if (error.code === 'ECONNECTION') {
            errorMessage = 'Failed to connect to email server. Please check your network connection.';
        } else if (error.responseCode === 550) {
            errorMessage = 'Email rejected by recipient server. Please check the recipient email address.';
        }
        res.status(500).json({
            success: false,
            message: errorMessage,
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});


// Bulk email sending endpoint
app.post('/api/send-bulk-emails', authenticateToken, async (req, res) => {
    try {
        const {emails} = req.body;
        if (!emails || !Array.isArray(emails) || emails.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Invalid emails array provided'
            });
        }
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            return res.status(500).json({
                success: false,
                message: 'Email configuration not found'
            });
        }
        const transporter = createEmailTransporter();
        if (process.env.EMAIL_USER !== 'demo@example.com') {
            try {
                await transporter.verify();
            } catch (verifyError) {
                return res.status(500).json({
                    success: false,
                    message: 'Email service configuration error'
                });
            }
        } else {
            console.log('📧 Bulk email: Development mode detected (demo credentials)');
        }
        const results = [];
        const batchSize = 5;
        for (let i = 0; i < emails.length; i += batchSize) {
            const batch = emails.slice(i, i + batchSize);
            const batchPromises = batch.map(async (emailData) => {
                try {
                    const mailOptions = {
                        from: `"ONGC Dehradun - SAIL" <${process.env.EMAIL_USER}>`,
                        to: emailData.to,
                        subject: emailData.subject,
                        html: emailData.html,
                        text: emailData.text || emailData.html?.replace(/<[^>]*>/g, ''),
                        attachments: []
                    };
                    if (emailData.attachTemplate) {
                        let pdfBuffer = null;
                        if (emailData.applicantData) {
                            try {
                                const regMatch = emailData.html ? emailData.html.match(/SAIL-\d{4}-\d{4}/) : null;
                                const registrationNumber = regMatch ? regMatch[0] : '';
                                pdfBuffer = await fillPDFForm(emailData.applicantData, registrationNumber);
                            } catch (error) {
                                console.error(`Error creating filled PDF for ${emailData.to}:`, error);
                            }
                        }
                        if (pdfBuffer) {
                            mailOptions.attachments.push({
                                filename: 'ONGC_Internship_Application_Form_Filled.pdf',
                                content: pdfBuffer,
                                contentType: 'application/pdf'
                            });
                        } else {
                            const templatePath = path.join(__dirname, 'templates', 'template.pdf');
                            try {
                                if (fs.existsSync(templatePath)) {
                                    mailOptions.attachments.push({
                                        filename: 'ONGC_Internship_Application_Form.pdf',
                                        path: templatePath,
                                        contentType: 'application/pdf'
                                    });
                                }
                            } catch (attachError) {
                                console.error(`Error attaching template for ${emailData.to}:`, attachError);
                            }
                        }
                    }
                    let info;
                    if (process.env.EMAIL_USER === 'demo@example.com') {
                        console.log(`📧 Simulating bulk email to: ${emailData.to}`);
                        info = {
                            messageId: `bulk-dev-${Date.now()}@localhost`,
                            accepted: [emailData.to],
                            rejected: [],
                            pending: [],
                            response: '250 OK: Bulk email simulated in development mode'
                        };
                        await new Promise(resolve => setTimeout(resolve, 500));
                    } else {
                        info = await transporter.sendMail(mailOptions);
                    }
                    return {
                        to: emailData.to,
                        success: true,
                        messageId: info.messageId
                    };
                } catch (error) {
                    console.error(`Failed to send email to ${emailData.to}:`, error);
                    return {
                        to: emailData.to,
                        success: false,
                        error: error.message
                    };
                }
            });
            const batchResults = await Promise.all(batchPromises);
            results.push(...batchResults);
            if (i + batchSize < emails.length) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }
        }
        const successCount = results.filter(r => r.success).length;
        const failureCount = results.filter(r => !r.success).length;
        res.json({
            success: true,
            message: `Bulk email sending completed. ${successCount} sent, ${failureCount} failed.`,
            results: results,
            summary: {
                total: emails.length,
                sent: successCount,
                failed: failureCount
            }
        });
    } catch (error) {
        console.error('Bulk email sending error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to send bulk emails',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});


// Authentication routes (SQL Database)
app.use('/api/auth', authRouter);

// Applicant routes (MongoDB)
const mentorRouter = require('./routes/mentors');
const applicantRouter = require('./routes/applicants');
app.use('/api/mentors', mentorRouter);
app.use('/api/applicants', applicantRouter);

// Legacy route redirects (for backward compatibility)
app.get('/api/shortlisted', authenticateToken, (req, res) => {
    res.redirect('/api/applicants/shortlisted');
});

app.get('/api/approved', authenticateToken, (req, res) => {
    res.redirect('/api/applicants/approved');
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    const mongoStatus = mongoose.connection.readyState === 1 ? 'MongoDB Connected' : 'Disconnected';
    const emailConfigured = !!(process.env.EMAIL_USER && process.env.EMAIL_PASS);

    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        mongodb: mongoStatus,
        database: 'MongoDB Only',
        email: emailConfigured ? 'Configured' : 'Not Configured'
    });
});
// Test email endpoint (no authentication required)
app.post('/api/test-email', async (req, res) => {
    try {
        const {to, subject, html} = req.body;
        console.log('📧 Test email request received:');
        console.log(`   📮 To: ${to}`);
        console.log(`   📝 Subject: ${subject}`);
        if (!to || !subject || !html) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: to, subject, html'
            });
        }
        if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
            return res.status(500).json({
                success: false,
                message: 'Email configuration not found. Please configure EMAIL_USER and EMAIL_PASS in environment variables.'
            });
        }
        const transporter = createEmailTransporter();
        if (process.env.EMAIL_USER !== 'demo@example.com') {
            try {
                await transporter.verify();
                console.log('✅ Email transporter verified successfully.');
            } catch (verifyError) {
                console.error('❌ Email transporter verification failed:', verifyError);
                return res.status(500).json({
                    success: false,
                    message: 'Email service configuration error. Please check your email credentials.'
                });
            }
        } else {
            console.log('📧 Test email: Development mode detected (demo credentials)');
        }
        const mailOptions = {
            from: `"ONGC Dehradun - SAIL" <${process.env.EMAIL_USER}>`,
            to: to,
            subject: subject,
            html: html,
            text: html.replace(/<[^>]*>/g, '')
        };
        let info;
        if (process.env.EMAIL_USER === 'demo@example.com') {
            console.log('📧 Development mode: Simulating test email send');
            console.log('   📮 To:', to);
            console.log('   📝 Subject:', subject);
            info = {
                messageId: `test-dev-${Date.now()}@localhost`,
                accepted: [to],
                rejected: [],
                pending: [],
                response: '250 OK: Test email simulated in development mode'
            };
            await new Promise(resolve => setTimeout(resolve, 1000));
        } else {
            info = await transporter.sendMail(mailOptions);
        }
        console.log('✅ Test email sent successfully:', {
            messageId: info.messageId,
            to: to,
            subject: subject
        });
        res.json({
            success: true,
            message: 'Test email sent successfully',
            messageId: info.messageId
        });
    } catch (error) {
        console.error('❌ Test email sending error:', error);
        let errorMessage = 'Failed to send test email';
        if (error.code === 'EAUTH') {
            errorMessage = 'Email authentication failed. Please check your email credentials.';
        } else if (error.code === 'ECONNECTION') {
            errorMessage = 'Failed to connect to email server. Please check your network connection.';
        }
        res.status(500).json({
            success: false,
            message: errorMessage,
            error: process.env.NODE_ENV === 'production' ? undefined : error.message
        });
    }
});


// Error handling
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({error: 'File too large. Maximum size is 10MB.'});
        }
    }

    console.error('Unhandled error:', error);

    // Don't leak error details in production
    if (process.env.NODE_ENV === 'production') {
        return res.status(500).json({
            error: 'Internal server error',
            message: 'Something went wrong'
        });
    }

    // In development, show more details
    res.status(500).json({
        error: error.message,
        stack: error.stack
    });
});

// Connect to database and start server
const startServer = async () => {
    try {
        // Connect to MongoDB for all data (authentication and applicants)
        await connectDB();

        


        const server = app.listen(PORT,'0.0.0.0', () => {
            console.log(`🚀 Server running on port http://0.0.0.0:${PORT}`);
            console.log(`🌍 Environment: ${process.env.NODE_ENV || 'production'}`);
            console.log(`📊 Health check: http://localhost                                                                        :${PORT}/api/health`);
            console.log('🔐 Authentication Demo credentials:');
            console.log('   HR Manager: hr@ongc.co.in / password123');
            console.log('   Admin: admin@ongc.co.in / admin123');
            console.log('   Viewer: viewer@ongc.co.in / viewer123');
            console.log('📝 Note: MongoDB handles all data (authentication and applicants)');
        });

        // Graceful shutdown
        process.on('SIGTERM', () => {
            console.log('SIGTERM received, shutting down gracefully');
            server.close(() => {
                console.log('Process terminated');
                process.exit(0);
            });
        });

        process.on('SIGINT', () => {
            console.log('SIGINT received, shutting down gracefully');
            server.close(() => {
                console.log('Process terminated');
                process.exit(0);
            });
        });

    } catch (error) {
        console.error('❌ Server startup failed:', error);
        process.exit(1);
    }
};
//change by 11 nov
const __dirname1 = path.resolve();

if (process.env.NODE_ENV === 'production'|| true) {

    app.use(express.static(path.join(__dirname1,'Frontend','dist')));

    app.get('*',(req, res )=>{
        
        res.sendFile(path.resolve(__dirname1, 'Frontend', 'dist', 'index.html'));
    });
    
}

startServer();
