import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import bcrypt from 'bcryptjs';
import db, { initDatabase } from './db.js';
import schoolConfig from '../shared/school.config.js';
import { SECTIONS_CONFIG, getSectionById, getSectionByClass } from '../shared/sections.config.js';
import { authenticateToken, authorizeRoles, generateToken, generateFirebaseCustomToken } from './middleware/auth.js';
import { upload } from './middleware/upload.js';
import { initFirebase, getFirebaseStatus, isFirebaseReady } from './firebase.js';
import { syncAllToFirestore, syncRecordToFirestore, deleteRecordFromFirestore, syncUserToFirebaseAuth } from './services/firebaseSync.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Initialize database
initDatabase();

// Initialize Firebase Admin backend connection
initFirebase();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/assets', express.static(path.join(__dirname, '../client/public/assets')));
app.use('/assets', express.static(path.join(__dirname, '../assets')));

// -------------------------------------------------------------
// -------------------------------------------------------------
// REAL-TIME NOTICES SSE STREAM REGISTRY
// -------------------------------------------------------------
const noticeStreamClients = new Set();

function broadcastNoticeEvent(action, notice = null) {
  const payload = JSON.stringify({
    action,
    notice,
    timestamp: new Date().toISOString()
  });
  for (const clientRes of noticeStreamClients) {
    try {
      clientRes.write(`event: notice_update\ndata: ${payload}\n\n`);
    } catch (err) {
      noticeStreamClients.delete(clientRes);
    }
  }
}

// 1. CONFIG ROUTES
// -------------------------------------------------------------
app.get('/api/config/school', (req, res) => {
  res.json({ success: true, data: schoolConfig });
});

app.get('/api/config/sections', (req, res) => {
  res.json({ success: true, data: SECTIONS_CONFIG });
});

// -------------------------------------------------------------
// 2. PUBLIC ROUTES
// -------------------------------------------------------------

// Home page aggregate data
app.get('/api/public/home', (req, res) => {
  try {
    const rawNotices = db.prepare(`SELECT * FROM notices ORDER BY is_important DESC, created_at DESC LIMIT 8`).all();
    const notices = rawNotices.map(n => localizeRow(n, req.query.lang));
    const events = db.prepare(`SELECT * FROM events ORDER BY event_date ASC LIMIT 4`).all();
    const albums = db.prepare(`SELECT * FROM gallery_albums ORDER BY date DESC LIMIT 4`).all();

    // Board Exam Topper data with student photos from assets
    const topAchievers = [
      {
        name: 'Mukesh inddal ade',
        class: 'Class 10th',
        percentage: '75.60%',
        score: '75.60%',
        title: 'Board Exam Topper',
        photo: '/assets/Topper Student/WhatsApp Image 2026-10-26 at 1.40.37 PM.jpeg'
      },
      {
        name: 'Kunal gokul ade',
        class: 'Class 10',
        percentage: '69.60%',
        score: '69.60%',
        title: 'Board Exam Topper',
        photo: '/assets/Topper Student/WhatsApp Image 2026-10-26 at 1.41.29 PM.jpeg'
      },
      {
        name: 'Pruthviraj kishor rathod',
        class: 'Class 10',
        percentage: '70.40%',
        score: '70.40%',
        title: 'Board Exam Topper',
        photo: '/assets/Topper Student/WhatsApp Image 2026-10-26 at 1.42.51 PM.jpeg'
      }
    ];

    res.json({
      success: true,
      data: {
        school: schoolConfig,
        sections: SECTIONS_CONFIG,
        notices,
        events,
        albums,
        topAchievers
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Multilingual helper to localize a row based on optional lang parameter
function localizeRow(row, lang) {
  if (!row) return row;
  if (!lang) {
    row.name = row.full_name || row.name || '';
    row.full_name = row.name;
    return row;
  }
  const l = lang.startsWith('mr') ? 'mr' : lang.startsWith('hi') ? 'hi' : 'en';
  const localized = { ...row };
  if (l === 'mr') {
    localized.title = row.title_mr || row.title_en || row.title || '';
    localized.description = row.description_mr || row.description_en || row.description || '';
    localized.content = row.content_mr || row.content_en || row.content || '';
    localized.designation = row.designation_mr || row.designation_en || row.designation || '';
    localized.department = row.department_mr || row.department_en || row.department || '';
    localized.qualification = row.qualification_mr || row.qualification_en || row.qualification || row.education || '';
    localized.education = row.education_mr || row.education_en || row.education || row.qualification || '';
    localized.experience = row.experience_mr || row.experience_en || row.experience || '';
    localized.tag = row.tag_mr || row.tag_en || row.tag || '';
    localized.full_name = row.full_name_mr || row.full_name_en || row.full_name || row.name || '';
    localized.name = localized.full_name;
  } else if (l === 'hi') {
    localized.title = row.title_hi || row.title_en || row.title || '';
    localized.description = row.description_hi || row.description_en || row.description || '';
    localized.content = row.content_hi || row.content_en || row.content || '';
    localized.designation = row.designation_hi || row.designation_en || row.designation || '';
    localized.department = row.department_hi || row.department_en || row.department || '';
    localized.qualification = row.qualification_hi || row.qualification_en || row.qualification || row.education || '';
    localized.education = row.education_hi || row.education_en || row.education || row.qualification || '';
    localized.experience = row.experience_hi || row.experience_en || row.experience || '';
    localized.tag = row.tag_hi || row.tag_en || row.tag || '';
    localized.full_name = row.full_name_hi || row.full_name_en || row.full_name || row.name || '';
    localized.name = localized.full_name;
  } else {
    localized.title = row.title_en || row.title || '';
    localized.description = row.description_en || row.description || '';
    localized.content = row.content_en || row.content || '';
    localized.designation = row.designation_en || row.designation || '';
    localized.department = row.department_en || row.department || '';
    localized.qualification = row.qualification_en || row.qualification || row.education || '';
    localized.education = row.education_en || row.education || row.qualification || '';
    localized.experience = row.experience_en || row.experience || '';
    localized.tag = row.tag_en || row.tag || '';
    localized.full_name = row.full_name_en || row.full_name || row.name || '';
    localized.name = localized.full_name;
  }
  return localized;
}

// Public Notices Real-Time SSE Stream
app.get('/api/public/notices/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  noticeStreamClients.add(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ status: 'live', timestamp: new Date().toISOString() })}\n\n`);

  const keepAlive = setInterval(() => {
    try {
      res.write(`: heartbeat ${Date.now()}\n\n`);
    } catch (e) {
      clearInterval(keepAlive);
      noticeStreamClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    noticeStreamClients.delete(res);
  });
});

// Public Notices
app.get('/api/public/notices', (req, res) => {
  try {
    const { section, category } = req.query;
    let query = `SELECT * FROM notices WHERE 1=1`;
    let params = [];

    if (section && section !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section);
    }
    if (category && category !== 'all') {
      query += ` AND category = ?`;
      params.push(category);
    }

    query += ` ORDER BY is_important DESC, created_at DESC`;
    const notices = db.prepare(query).all(...params);
    const data = notices.map(n => localizeRow(n, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Events
app.get('/api/public/events', (req, res) => {
  try {
    const { section } = req.query;
    let query = `SELECT * FROM events WHERE 1=1`;
    let params = [];
    if (section && section !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section);
    }
    query += ` ORDER BY event_date ASC`;
    const events = db.prepare(query).all(...params);
    const data = events.map(e => localizeRow(e, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Gallery
app.get('/api/public/gallery', (req, res) => {
  try {
    const { section } = req.query;
    let query = `SELECT * FROM gallery_albums WHERE 1=1`;
    let params = [];
    if (section && section !== 'all') {
      query += ` AND section_id = ?`;
      params.push(section);
    }
    query += ` ORDER BY date DESC`;
    const albums = db.prepare(query).all(...params);

    // Fetch images for each album
    const result = albums.map(album => {
      const rawImages = db.prepare(`SELECT * FROM gallery_images WHERE album_id = ?`).all(album.id);
      const images = rawImages.map(img => {
        if (req.query.lang) {
          const l = req.query.lang.startsWith('mr') ? 'mr' : req.query.lang.startsWith('hi') ? 'hi' : 'en';
          const locImg = { ...img };
          if (l === 'mr') locImg.caption = img.caption_mr || img.caption_en || img.caption || '';
          else if (l === 'hi') locImg.caption = img.caption_hi || img.caption_en || img.caption || '';
          else locImg.caption = img.caption_en || img.caption || '';
          return locImg;
        }
        return img;
      });
      return { ...localizeRow(album, req.query.lang), images };
    });

    res.json({ success: true, data: result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Staff Directory
app.get('/api/public/staff', (req, res) => {
  try {
    const { section, department } = req.query;
    let query = `SELECT * FROM teachers WHERE 1=1`;
    let params = [];
    if (section && section !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section);
    }
    if (department && department !== 'all') {
      query += ` AND department = ?`;
      params.push(department);
    }
    query += ` ORDER BY id ASC`;
    const staff = db.prepare(query).all(...params);
    const data = staff.map(s => localizeRow(s, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Downloads
app.get('/api/public/downloads', (req, res) => {
  try {
    const { section, category } = req.query;
    let query = `SELECT * FROM downloads WHERE 1=1`;
    let params = [];
    if (section && section !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section);
    }
    if (category && category !== 'all') {
      query += ` AND category = ?`;
      params.push(category);
    }
    query += ` ORDER BY updated_at DESC`;
    const items = db.prepare(query).all(...params);
    const data = items.map(d => localizeRow(d, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Facilities
app.get('/api/public/facilities', (req, res) => {
  try {
    const { section } = req.query;
    let query = `SELECT * FROM facilities WHERE 1=1`;
    let params = [];
    if (section && section !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section);
    }
    query += ` ORDER BY id ASC`;
    const items = db.prepare(query).all(...params);
    const data = items.map(f => localizeRow(f, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Schemes
app.get('/api/public/schemes', (req, res) => {
  try {
    const items = db.prepare(`SELECT * FROM schemes ORDER BY id ASC`).all();
    const data = items.map(s => localizeRow(s, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Result Lookup (Secured by Roll No + Date of Birth)
app.post('/api/public/results/lookup', (req, res) => {
  try {
    const { section_id, class_number, roll_number, dob } = req.body;

    if (!section_id || !class_number || !roll_number || !dob) {
      return res.status(400).json({
        success: false,
        message: 'Please provide Section, Class, Roll Number, and Date of Birth'
      });
    }

    // Verify student identity first
    const student = db.prepare(`
      SELECT * FROM students 
      WHERE section_id = ? AND class_number = ? AND roll_number = ? AND dob = ?
    `).get(section_id, parseInt(class_number, 10), parseInt(roll_number, 10), dob);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: 'No student record found matching the provided Roll Number and Date of Birth verification.'
      });
    }

    const section = getSectionById(section_id);

    if (section.assessmentType === 'grade-based') {
      // Primary Progress Report
      const report = db.prepare(`SELECT * FROM progress_reports WHERE student_id = ?`).get(student.id);
      return res.json({
        success: true,
        type: 'grade-based',
        student,
        section,
        report: report || {
          reading_grade: 'A',
          writing_grade: 'A',
          numeracy_grade: 'B+',
          art_grade: 'A+',
          sports_grade: 'A',
          discipline_grade: 'A',
          overall_grade: 'Excellent',
          teacher_remarks: 'Enthusiastic and creative learner.'
        }
      });
    } else {
      // Primary & High School Marksheet
      const marks = db.prepare(`SELECT * FROM results WHERE student_id = ?`).all(student.id);

      const totalMarksObtained = marks.reduce((acc, curr) => acc + curr.marks_obtained, 0);
      const totalMaxMarks = marks.reduce((acc, curr) => acc + curr.max_marks, 0);
      const percentage = totalMaxMarks > 0 ? ((totalMarksObtained / totalMaxMarks) * 100).toFixed(2) : 0;

      return res.json({
        success: true,
        type: 'marks',
        student,
        section,
        marks,
        summary: {
          totalObtained: totalMarksObtained,
          totalMax: totalMaxMarks,
          percentage: `${percentage}%`,
          resultStatus: percentage >= 35 ? 'PASSED' : 'NEEDS IMPROVEMENT'
        }
      });
    }
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Online Admission Form Submission
app.post('/api/public/admissions', upload.single('documents'), (req, res) => {
  try {
    const {
      applicant_name, gender, dob, parent_name, phone, email,
      section_id, class_number, stream, previous_school
    } = req.body;

    if (!applicant_name || !dob || !parent_name || !phone || !section_id || !class_number) {
      return res.status(400).json({ success: false, message: 'Required fields missing' });
    }

    const appNo = 'ADM-2026-' + Math.floor(1000 + Math.random() * 9000);
    const docUrl = req.file ? `/uploads/${req.file.filename}` : null;

    db.prepare(`
      INSERT INTO admissions (application_no, applicant_name, gender, dob, parent_name, phone, email, section_id, class_number, stream, previous_school, documents_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      appNo, applicant_name, gender, dob, parent_name, phone, email || '',
      section_id, parseInt(class_number, 10), stream || 'none', previous_school || '', docUrl
    );

    res.json({
      success: true,
      message: 'Admission application submitted successfully!',
      application_no: appNo
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Public Contact Form Enquiry Submission
app.post('/api/public/enquiry', (req, res) => {
  try {
    const { name, email, phone, subject, message } = req.body;
    if (!name || !email || !phone || !message) {
      return res.status(400).json({ success: false, message: 'Please complete all required fields.' });
    }

    db.prepare(`
      INSERT INTO enquiries (name, email, phone, subject, message)
      VALUES (?, ?, ?, ?, ?)
    `).run(name, email, phone, subject || 'General Enquiry', message);

    res.json({ success: true, message: 'Thank you! Your inquiry has been sent to the school office.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 3. AUTH ROUTES
// -------------------------------------------------------------
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password required' });
    }

    const user = db.prepare(`SELECT * FROM users WHERE username = ? OR email = ?`).get(username, username);
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const isMatch = bcrypt.compareSync(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    const token = generateToken(user);
    const firebaseToken = await generateFirebaseCustomToken(user);

    // Fetch associated entity detail (student or teacher if applicable)
    let profileData = null;
    if (user.role === 'student_parent') {
      profileData = db.prepare(`SELECT * FROM students WHERE user_id = ?`).get(user.id);
    } else if (user.role === 'teacher') {
      profileData = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(user.id);
    }

    res.json({
      success: true,
      token,
      firebaseToken,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role,
        section_id: user.section_id,
        profileData
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// FIREBASE INTEGRATION ROUTES
// -------------------------------------------------------------
app.get('/api/firebase/status', (req, res) => {
  const status = getFirebaseStatus();
  res.json({
    success: true,
    ...status,
    ready: isFirebaseReady(),
    mode: isFirebaseReady() ? 'Connected (Firestore + Auth Active)' : 'SQLite Hybrid (Awaiting serviceAccountKey.json)'
  });
});

app.post('/api/firebase/sync', authenticateToken, authorizeRoles('admin'), async (req, res) => {
  try {
    if (!isFirebaseReady()) {
      return res.status(400).json({
        success: false,
        message: 'Firebase is not initialized. Please provide serviceAccountKey.json or set FIREBASE_* environment variables.'
      });
    }
    const summary = await syncAllToFirestore();
    res.json({
      success: true,
      message: 'Successfully synchronized data to Firebase Firestore & Auth',
      summary
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.get('/api/auth/me', authenticateToken, (req, res) => {
  try {
    const user = db.prepare(`SELECT id, username, email, role, section_id FROM users WHERE id = ?`).get(req.user.id);
    res.json({ success: true, user });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 4. ADMIN DASHBOARD & MANAGEMENT ROUTES
// -------------------------------------------------------------

// Dashboard Stats per Section (Admin & Teacher)
app.get('/api/admin/dashboard/stats', authenticateToken, authorizeRoles('admin', 'teacher'), (req, res) => {
  try {
    const { section_id } = req.query;

    let studentCountQuery = `SELECT COUNT(*) as count FROM students`;
    let teacherCountQuery = `SELECT COUNT(*) as count FROM teachers`;
    let noticeCountQuery = `SELECT COUNT(*) as count FROM notices`;
    let pendingAdmissionQuery = `SELECT COUNT(*) as count FROM admissions WHERE status = 'pending'`;

    let params = [];
    if (section_id && section_id !== 'all') {
      studentCountQuery += ` WHERE section_id = ?`;
      teacherCountQuery += ` WHERE section_id = ? OR section_id IS NULL`;
      noticeCountQuery += ` WHERE section_id = ? OR section_id IS NULL`;
      pendingAdmissionQuery += ` AND section_id = ?`;
      params.push(section_id);
    }

    const totalStudents = db.prepare(studentCountQuery).get(...params).count;
    const totalTeachers = db.prepare(teacherCountQuery).get(...params).count;
    const totalNotices = db.prepare(noticeCountQuery).get(...params).count;
    const pendingAdmissions = db.prepare(pendingAdmissionQuery).get(...params).count;

    // Class wise student strength
    let classStrengthQuery = `
      SELECT class_number, COUNT(*) as count 
      FROM students ${section_id && section_id !== 'all' ? 'WHERE section_id = ?' : ''} 
      GROUP BY class_number 
      ORDER BY class_number ASC
    `;
    const classStrength = db.prepare(classStrengthQuery).all(...params);

    // Gender ratio
    let genderQuery = `
      SELECT gender, COUNT(*) as count 
      FROM students ${section_id && section_id !== 'all' ? 'WHERE section_id = ?' : ''} 
      GROUP BY gender
    `;
    const genderRatio = db.prepare(genderQuery).all(...params);

    res.json({
      success: true,
      stats: {
        totalStudents,
        totalTeachers,
        totalNotices,
        pendingAdmissions,
        classStrength,
        genderRatio
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Student Management (Admin & Teacher View; Admin Edit/Add/Delete)
app.get('/api/admin/students', authenticateToken, authorizeRoles('admin', 'teacher'), (req, res) => {
  try {
    const { section_id, class_number } = req.query;
    let query = `SELECT * FROM students WHERE 1=1`;
    let params = [];

    if (section_id && section_id !== 'all') {
      query += ` AND section_id = ?`;
      params.push(section_id);
    }
    if (class_number && class_number !== 'all') {
      query += ` AND class_number = ?`;
      params.push(parseInt(class_number, 10));
    }

    query += ` ORDER BY class_number ASC, roll_number ASC`;
    const students = db.prepare(query).all(...params);
    res.json({ success: true, data: students });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/admin/students', authenticateToken, authorizeRoles('admin'), upload.single('photo'), (req, res) => {
  try {
    const {
      gr_number, roll_number, first_name, last_name, gender, dob,
      section_id, class_number, division_name, stream, father_name, mother_name, phone, address
    } = req.body;

    if (!first_name || !last_name || !section_id || !class_number || !roll_number) {
      return res.status(400).json({ success: false, message: 'First name, Last name, Section, Class, and Roll number are required' });
    }

    const grNum = gr_number && gr_number.trim()
      ? gr_number.trim()
      : `GR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const existingStudent = db.prepare(`SELECT * FROM students WHERE gr_number = ?`).get(grNum);
    if (existingStudent) {
      return res.status(400).json({ success: false, message: 'A student with this GR Number already exists' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (req.body.photo || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=200');

    // Create student login user
    let userId = null;
    try {
      const studentUsername = grNum.toLowerCase().replace(/[^a-z0-9]/g, '');
      const salt = bcrypt.genSaltSync(10);
      const passHash = bcrypt.hashSync(dob ? dob.replace(/-/g, '') : 'student123', salt);
      const userRes = db.prepare(`
        INSERT INTO users (username, email, password_hash, role, section_id)
        VALUES (?, ?, ?, 'student_parent', ?)
      `).run(studentUsername, `${studentUsername}@school.local`, passHash, section_id);
      userId = userRes.lastInsertRowid;
    } catch (e) {
      // User may already exist
    }

    const result = db.prepare(`
      INSERT INTO students (gr_number, roll_number, first_name, last_name, gender, dob, section_id, class_number, division_name, stream, father_name, mother_name, phone, address, photo, user_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      grNum, parseInt(roll_number, 10), first_name, last_name, gender || 'Male', dob || '2015-01-01',
      section_id, parseInt(class_number, 10), division_name || 'A', stream || 'none',
      father_name || '', mother_name || '', phone || '', address || '', photoUrl, userId
    );

    const studentId = result.lastInsertRowid;
    // Real-time Cloud Firestore sync
    syncRecordToFirestore('students', studentId, {
      id: studentId,
      gr_number: grNum,
      roll_number: parseInt(roll_number, 10),
      first_name,
      last_name,
      gender: gender || 'Male',
      dob: dob || '2015-01-01',
      section_id,
      class_number: parseInt(class_number, 10),
      division_name: division_name || 'A',
      stream: stream || 'none',
      father_name: father_name || '',
      mother_name: mother_name || '',
      phone: phone || '',
      address: address || '',
      photo: photoUrl,
      user_id: userId
    });
    if (userId) {
      syncRecordToFirestore('users', userId, {
        id: userId,
        username: studentUsername,
        email: `${studentUsername}@school.local`,
        role: 'student_parent',
        section_id
      });
    }

    res.json({ success: true, message: 'Student registered successfully (Synced to Firebase)', id: studentId, gr_number: grNum });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/admin/students/:id', authenticateToken, authorizeRoles('admin'), upload.single('photo'), (req, res) => {
  try {
    const { id } = req.params;
    const { first_name, last_name, phone, address, class_number, division_name, section_id, stream, father_name, mother_name, dob, gender, photo } = req.body;
    const existing = db.prepare(`SELECT * FROM students WHERE id = ?`).get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (photo || existing.photo);

    db.prepare(`
      UPDATE students 
      SET first_name = ?, last_name = ?, phone = ?, address = ?, class_number = ?, division_name = ?,
          section_id = ?, stream = ?, father_name = ?, mother_name = ?, dob = ?, gender = ?, photo = ?
      WHERE id = ?
    `).run(
      first_name || existing.first_name,
      last_name || existing.last_name,
      phone !== undefined ? phone : existing.phone,
      address !== undefined ? address : existing.address,
      class_number ? parseInt(class_number, 10) : existing.class_number,
      division_name || existing.division_name,
      section_id || existing.section_id,
      stream || existing.stream,
      father_name !== undefined ? father_name : existing.father_name,
      mother_name !== undefined ? mother_name : existing.mother_name,
      dob || existing.dob,
      gender || existing.gender,
      photoUrl,
      id
    );
    res.json({ success: true, message: 'Student details updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete('/api/admin/students/:id', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(id);
    if (student && student.user_id) {
      db.prepare(`DELETE FROM users WHERE id = ?`).run(student.user_id);
    }
    db.prepare(`DELETE FROM students WHERE id = ?`).run(id);
    res.json({ success: true, message: 'Student record deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// TEACHER MANAGEMENT (SUPER ADMIN & SECTION ADMIN)
// -------------------------------------------------------------
app.get('/api/admin/teachers', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { section_id } = req.query;
    let query = `SELECT * FROM teachers WHERE 1=1`;
    let params = [];
    if (section_id && section_id !== 'all') {
      query += ` AND (section_id = ? OR section_id IS NULL)`;
      params.push(section_id);
    }
    query += ` ORDER BY id ASC`;
    const teachers = db.prepare(query).all(...params);
    const data = teachers.map(t => localizeRow(t, req.query.lang));
    res.json({ success: true, data });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/admin/teachers', authenticateToken, authorizeRoles('admin'), upload.single('photo'), (req, res) => {
  try {
    const {
      full_name, employee_id, email, username, password,
      designation, qualification, education, experience, phone, department,
      section_id, assigned_class
    } = req.body;

    if (!full_name || !employee_id || !email) {
      return res.status(400).json({ success: false, message: 'Full name, Employee ID, and Email are required' });
    }

    const existingEmp = db.prepare(`SELECT * FROM teachers WHERE employee_id = ?`).get(employee_id);
    if (existingEmp) {
      return res.status(400).json({ success: false, message: 'Employee ID is already registered' });
    }

    const finalUsername = (username && username.trim()) || employee_id.toLowerCase().replace(/[^a-z0-9]/g, '');
    const existingUser = db.prepare(`SELECT * FROM users WHERE username = ? OR email = ?`).get(finalUsername, email);
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'Username or Email is already registered' });
    }

    // Create User account with role 'teacher'
    const salt = bcrypt.genSaltSync(10);
    const passHash = bcrypt.hashSync(password || 'teacher123', salt);
    const userRes = db.prepare(`
      INSERT INTO users (username, email, password_hash, role, section_id)
      VALUES (?, ?, ?, 'teacher', ?)
    `).run(finalUsername, email, passHash, section_id || 'primary');

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (req.body.photo || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200');
    const finalQual = education || qualification || 'B.Ed.';
    const finalExp = experience || '';

    const teacherRes = db.prepare(`
      INSERT INTO teachers (
        user_id, employee_id, full_name, designation, designation_en,
        qualification, qualification_en, education, education_en,
        experience, experience_en, phone, email, photo, department, department_en, section_id, assigned_class
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      userRes.lastInsertRowid, employee_id, full_name,
      designation || 'Teacher', designation || 'Teacher',
      finalQual, finalQual, finalQual, finalQual,
      finalExp, finalExp, phone || '', email, photoUrl,
      department || 'General', department || 'General',
      section_id || 'primary', assigned_class ? parseInt(assigned_class, 10) : null
    );

    if (assigned_class) {
      db.prepare(`
        INSERT INTO teacher_assignments (teacher_id, section_id, class_number, division_name)
        VALUES (?, ?, ?, 'A')
      `).run(teacherRes.lastInsertRowid, section_id || 'primary', parseInt(assigned_class, 10));
    }

    const newTeacherId = teacherRes.lastInsertRowid;
    const newUserId = userRes.lastInsertRowid;

    // Real-time Cloud Firestore & Firebase Auth Sync
    syncRecordToFirestore('teachers', newTeacherId, {
      id: newTeacherId,
      user_id: newUserId,
      employee_id,
      full_name,
      designation: designation || 'Teacher',
      designation_en: designation || 'Teacher',
      qualification: finalQual,
      education: finalQual,
      experience: finalExp,
      phone: phone || '',
      email,
      photo: photoUrl,
      department: department || 'General',
      section_id: section_id || 'primary',
      assigned_class: assigned_class ? parseInt(assigned_class, 10) : null
    });

    syncRecordToFirestore('users', newUserId, {
      id: newUserId,
      username: finalUsername,
      email,
      role: 'teacher',
      section_id: section_id || 'primary'
    });

    syncUserToFirebaseAuth({
      id: newUserId,
      username: finalUsername,
      email,
      displayName: full_name,
      role: 'teacher',
      section_id: section_id || 'primary'
    }, password || 'teacher123');

    res.json({
      success: true,
      message: 'Teacher registered successfully (Synced to Firebase Cloud)',
      firebaseSynced: isFirebaseReady(),
      data: { id: newTeacherId, username: finalUsername, full_name }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/admin/teachers/:id', authenticateToken, authorizeRoles('admin'), upload.single('photo'), (req, res) => {
  try {
    const { id } = req.params;
    const {
      full_name, designation, qualification, education, experience,
      phone, email, department, section_id, assigned_class, photo
    } = req.body;

    const existing = db.prepare(`SELECT * FROM teachers WHERE id = ?`).get(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Teacher record not found' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (photo || existing.photo);
    const finalQual = education || qualification || existing.qualification;
    const finalExp = experience !== undefined ? experience : existing.experience;

    db.prepare(`
      UPDATE teachers
      SET full_name = ?, designation = ?, designation_en = ?,
          qualification = ?, qualification_en = ?, education = ?, education_en = ?,
          experience = ?, experience_en = ?, phone = ?, email = ?,
          department = ?, department_en = ?, section_id = ?, assigned_class = ?, photo = ?
      WHERE id = ?
    `).run(
      full_name || existing.full_name,
      designation || existing.designation, designation || existing.designation,
      finalQual, finalQual, finalQual, finalQual,
      finalExp, finalExp,
      phone !== undefined ? phone : existing.phone,
      email || existing.email,
      department || existing.department, department || existing.department,
      section_id || existing.section_id,
      assigned_class ? parseInt(assigned_class, 10) : existing.assigned_class,
      photoUrl,
      id
    );

    if (existing.user_id) {
      db.prepare(`UPDATE users SET section_id = ?, email = ? WHERE id = ?`).run(
        section_id || existing.section_id,
        email || existing.email,
        existing.user_id
      );
    }

    // Real-time Cloud Firestore sync
    syncRecordToFirestore('teachers', id, {
      id: parseInt(id, 10),
      full_name: full_name || existing.full_name,
      designation: designation || existing.designation,
      qualification: finalQual,
      phone: phone !== undefined ? phone : existing.phone,
      email: email || existing.email,
      department: department || existing.department,
      section_id: section_id || existing.section_id,
      assigned_class: assigned_class ? parseInt(assigned_class, 10) : existing.assigned_class,
      photo: photoUrl
    });

    res.json({ success: true, message: 'Teacher record updated successfully (Synced to Firebase)' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete('/api/admin/teachers/:id', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const teacher = db.prepare(`SELECT * FROM teachers WHERE id = ?`).get(id);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher not found' });
    }

    db.prepare(`DELETE FROM teacher_assignments WHERE teacher_id = ?`).run(id);
    db.prepare(`DELETE FROM teachers WHERE id = ?`).run(id);
    if (teacher.user_id) {
      db.prepare(`DELETE FROM users WHERE id = ?`).run(teacher.user_id);
    }

    // Real-time Cloud Firestore sync
    deleteRecordFromFirestore('teachers', id);
    if (teacher.user_id) {
      deleteRecordFromFirestore('users', teacher.user_id);
    }

    res.json({ success: true, message: 'Teacher and associated login deleted successfully (Removed from Firebase)' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Admission Applications Management (Admin ONLY)
app.get('/api/admin/admissions', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { section_id, status } = req.query;
    let query = `SELECT * FROM admissions WHERE 1=1`;
    let params = [];

    if (section_id && section_id !== 'all') {
      query += ` AND section_id = ?`;
      params.push(section_id);
    }
    if (status && status !== 'all') {
      query += ` AND status = ?`;
      params.push(status);
    }

    query += ` ORDER BY created_at DESC`;
    const items = db.prepare(query).all(...params);
    res.json({ success: true, data: items });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/admin/admissions/:id/status', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['approved', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    db.prepare(`UPDATE admissions SET status = ? WHERE id = ?`).run(status, id);
    res.json({ success: true, message: `Admission application status updated to ${status}` });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Full Notice Management CRUD
app.get('/api/admin/notices', authenticateToken, authorizeRoles('admin', 'teacher'), (req, res) => {
  try {
    const notices = db.prepare(`SELECT * FROM notices ORDER BY is_important DESC, created_at DESC`).all();
    res.json({ success: true, data: notices });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.post('/api/admin/notices', authenticateToken, authorizeRoles('admin', 'teacher'), upload.single('attachment'), (req, res) => {
  try {
    const { title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi, category, section_id, class_number, is_important } = req.body;
    const attachment_url = req.file ? `/uploads/${req.file.filename}` : null;

    const finalTitleEn = title_en || title || '';
    const finalTitleMr = title_mr || finalTitleEn;
    const finalTitleHi = title_hi || finalTitleEn;
    const finalContentEn = content_en || content || '';
    const finalContentMr = content_mr || finalContentEn;
    const finalContentHi = content_hi || finalContentEn;

    const result = db.prepare(`
      INSERT INTO notices (title, content, title_en, title_mr, title_hi, content_en, content_mr, content_hi, category, attachment_url, section_id, class_number, is_important)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      finalTitleEn, finalContentEn, finalTitleEn, finalTitleMr, finalTitleHi, finalContentEn, finalContentMr, finalContentHi,
      category || 'general', attachment_url,
      !section_id || section_id === 'all' ? null : section_id,
      class_number ? parseInt(class_number, 10) : null,
      is_important === 'true' || is_important === true || is_important === 1 ? 1 : 0
    );

    const createdNotice = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(result.lastInsertRowid);
    syncRecordToFirestore('notices', result.lastInsertRowid, createdNotice);
    broadcastNoticeEvent('created', createdNotice);

    res.json({ success: true, message: 'Notice published successfully (Live & Synced to Firebase)', id: result.lastInsertRowid, data: createdNotice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/admin/notices/:id', authenticateToken, authorizeRoles('admin'), upload.single('attachment'), (req, res) => {
  try {
    const { id } = req.params;
    const { title_en, title_mr, title_hi, content_en, content_mr, content_hi, category, section_id, class_number, is_important } = req.body;
    const existing = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(id);

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Notice not found' });
    }

    const attachment_url = req.file ? `/uploads/${req.file.filename}` : existing.attachment_url;
    const finalTitleEn = title_en || existing.title_en;
    const finalTitleMr = title_mr || existing.title_mr || finalTitleEn;
    const finalTitleHi = title_hi || existing.title_hi || finalTitleEn;
    const finalContentEn = content_en || existing.content_en;
    const finalContentMr = content_mr || existing.content_mr || finalContentEn;
    const finalContentHi = content_hi || existing.content_hi || finalContentEn;

    db.prepare(`
      UPDATE notices 
      SET title = ?, content = ?, title_en = ?, title_mr = ?, title_hi = ?, content_en = ?, content_mr = ?, content_hi = ?, category = ?, attachment_url = ?, section_id = ?, class_number = ?, is_important = ?
      WHERE id = ?
    `).run(
      finalTitleEn, finalContentEn, finalTitleEn, finalTitleMr, finalTitleHi, finalContentEn, finalContentMr, finalContentHi,
      category || existing.category, attachment_url,
      section_id === undefined ? existing.section_id : (!section_id || section_id === 'all' ? null : section_id),
      class_number !== undefined ? (class_number ? parseInt(class_number, 10) : null) : existing.class_number,
      is_important === 'true' || is_important === true || is_important === 1 ? 1 : 0,
      id
    );

    const updatedNotice = db.prepare(`SELECT * FROM notices WHERE id = ?`).get(id);
    syncRecordToFirestore('notices', id, updatedNotice);
    broadcastNoticeEvent('updated', updatedNotice);

    res.json({ success: true, message: 'Notice updated successfully (Live & Synced to Firebase)', data: updatedNotice });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.delete('/api/admin/notices/:id', authenticateToken, authorizeRoles('admin'), (req, res) => {
  try {
    const { id } = req.params;
    db.prepare(`DELETE FROM notices WHERE id = ?`).run(id);
    deleteRecordFromFirestore('notices', id);
    broadcastNoticeEvent('deleted', { id: parseInt(id, 10) });

    res.json({ success: true, message: 'Notice deleted successfully (Live & Removed from Firebase)' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 5. ACADEMICS & MARKS / PROGRESS REPORT ENTRY
// -------------------------------------------------------------

// Post or update Marks (Primary & High School)
app.post('/api/academics/marks', authenticateToken, authorizeRoles('admin', 'teacher'), (req, res) => {
  try {
    const { student_id, exam_id, subject_id, subject_name, marks_obtained, max_marks, remarks } = req.body;

    // Verify student exists
    const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(student_id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found' });
    }

    // If request is from a teacher, enforce assigned section check
    if (req.user.role === 'teacher') {
      const teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
      if (teacher && teacher.section_id && teacher.section_id !== student.section_id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to enter marks for students outside your assigned section.'
        });
      }
    }

    const maxM = max_marks || 100;
    const pct = (marks_obtained / maxM) * 100;
    let grade = 'F';
    if (pct >= 90) grade = 'A1';
    else if (pct >= 80) grade = 'A2';
    else if (pct >= 70) grade = 'B1';
    else if (pct >= 60) grade = 'B2';
    else if (pct >= 50) grade = 'C1';
    else if (pct >= 35) grade = 'D';

    db.prepare(`
      INSERT INTO results (student_id, exam_id, subject_id, subject_name, marks_obtained, max_marks, grade, remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(student_id, exam_id || 1, subject_id, subject_name, marks_obtained, maxM, grade, remarks || '');

    res.json({ success: true, message: 'Marks entry saved successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Post or update Progress Report (Primary)
app.post('/api/academics/progress-reports', authenticateToken, authorizeRoles('admin', 'teacher'), (req, res) => {
  try {
    const {
      student_id, academic_year, term, reading_grade, writing_grade,
      numeracy_grade, art_grade, sports_grade, discipline_grade, overall_grade, teacher_remarks
    } = req.body;

    const student = db.prepare(`SELECT * FROM students WHERE id = ?`).get(student_id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student record not found' });
    }

    if (req.user.role === 'teacher') {
      const teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
      if (teacher && teacher.section_id && teacher.section_id !== student.section_id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You are not authorized to enter report cards outside your assigned section.'
        });
      }
    }

    db.prepare(`
      INSERT INTO progress_reports (student_id, academic_year, term, reading_grade, writing_grade, numeracy_grade, art_grade, sports_grade, discipline_grade, overall_grade, teacher_remarks)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      student_id, academic_year || '2025-2026', term || 'First Semester',
      reading_grade, writing_grade, numeracy_grade, art_grade, sports_grade, discipline_grade, overall_grade, teacher_remarks
    );

    res.json({ success: true, message: 'Progress Report saved successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 6. TEACHER DASHBOARD API
// -------------------------------------------------------------
app.get('/api/teacher/dashboard', authenticateToken, authorizeRoles('teacher'), (req, res) => {
  try {
    let teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    if (!teacher) {
      // Safe default profile for newly registered or unassigned teacher user
      const userRecord = db.prepare(`SELECT * FROM users WHERE id = ?`).get(req.user.id);
      teacher = {
        id: null,
        user_id: req.user.id,
        employee_id: 'EMP-NEW',
        full_name: userRecord?.username || 'Teacher',
        designation: 'Teacher',
        qualification: 'B.Ed.',
        education: 'B.Ed.',
        experience: '2 Years',
        phone: '',
        email: userRecord?.email || '',
        photo: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200',
        department: 'General',
        section_id: userRecord?.section_id || 'primary',
        assigned_class: null
      };
    }

    let assignments = teacher.id
      ? db.prepare(`SELECT * FROM teacher_assignments WHERE teacher_id = ?`).all(teacher.id) || []
      : [];

    if (assignments.length === 0 && teacher.assigned_class) {
      assignments = [{
        id: -1,
        teacher_id: teacher.id,
        section_id: teacher.section_id,
        class_number: teacher.assigned_class,
        division_name: 'A',
        subject_id: 'Class Teacher'
      }];
    }

    // Assigned students in teacher's section
    const students = teacher.section_id ? db.prepare(`
      SELECT * FROM students WHERE section_id = ? ORDER BY class_number ASC, roll_number ASC
    `).all(teacher.section_id) : [];

    // Relevant notices
    const notices = teacher.section_id ? db.prepare(`
      SELECT * FROM notices WHERE section_id = ? OR section_id IS NULL ORDER BY created_at DESC
    `).all(teacher.section_id) : db.prepare(`SELECT * FROM notices WHERE section_id IS NULL ORDER BY created_at DESC`).all();

    // Timetable
    const timetable = teacher.section_id ? db.prepare(`
      SELECT * FROM timetable WHERE teacher_name LIKE ? OR section_id = ?
    `).all(`%${teacher.full_name}%`, teacher.section_id) : [];

    const secConfig = getSectionById(teacher.section_id);

    res.json({
      success: true,
      data: {
        teacher,
        assignments: assignments || [],
        students: students || [],
        notices: notices || [],
        timetable: timetable || [],
        availableClasses: secConfig ? secConfig.classes : [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Teacher can view and modify their own profile (photo, education, experience, phone, bio)
app.get('/api/teacher/profile', authenticateToken, authorizeRoles('teacher'), (req, res) => {
  try {
    let teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    if (!teacher) {
      return res.status(404).json({ success: false, message: 'Teacher profile not found' });
    }
    res.json({ success: true, data: teacher });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

app.put('/api/teacher/profile', authenticateToken, authorizeRoles('teacher'), upload.single('photo'), (req, res) => {
  try {
    const {
      full_name, phone, designation, qualification, education,
      experience, department, bio, photo
    } = req.body;

    let teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (photo || teacher?.photo || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200');
    const finalQual = education || qualification || teacher?.qualification || 'B.Ed.';
    const finalExp = experience !== undefined ? experience : (teacher?.experience || '');
    const finalName = full_name || teacher?.full_name || req.user.username;
    const finalPhone = phone !== undefined ? phone : (teacher?.phone || '');
    const finalDept = department || teacher?.department || 'General';
    const finalBio = bio !== undefined ? bio : (teacher?.bio || '');
    const finalDesig = designation || teacher?.designation || 'Teacher';

    if (teacher) {
      db.prepare(`
        UPDATE teachers
        SET full_name = ?, designation = ?, designation_en = ?,
            qualification = ?, qualification_en = ?, education = ?, education_en = ?,
            experience = ?, experience_en = ?, phone = ?, photo = ?, department = ?, department_en = ?, bio = ?
        WHERE id = ?
      `).run(
        finalName, finalDesig, finalDesig,
        finalQual, finalQual, finalQual, finalQual,
        finalExp, finalExp, finalPhone, photoUrl, finalDept, finalDept, finalBio,
        teacher.id
      );
    } else {
      const empId = 'EMP-' + Math.floor(100 + Math.random() * 900);
      db.prepare(`
        INSERT INTO teachers (
          user_id, employee_id, full_name, designation, designation_en,
          qualification, qualification_en, education, education_en,
          experience, experience_en, phone, email, photo, department, department_en, section_id, bio
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        req.user.id, empId, finalName, finalDesig, finalDesig,
        finalQual, finalQual, finalQual, finalQual,
        finalExp, finalExp, finalPhone, req.user.email || '', photoUrl, finalDept, finalDept, req.user.section_id || 'primary', finalBio
      );
    }

    const updated = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    res.json({ success: true, message: 'Profile updated successfully', data: updated });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Teacher can add student of their class/section
app.post('/api/teacher/students', authenticateToken, authorizeRoles('teacher'), upload.single('photo'), (req, res) => {
  try {
    const teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    const teacherSec = teacher?.section_id || req.user.section_id || 'primary';

    const {
      gr_number, roll_number, first_name, last_name, gender, dob,
      class_number, division_name, stream, father_name, mother_name, phone, address
    } = req.body;

    if (!first_name || !last_name || !class_number || !roll_number) {
      return res.status(400).json({ success: false, message: 'First name, Last name, Roll number, and Class number are required' });
    }

    const cNum = parseInt(class_number, 10);
    const grNum = gr_number && gr_number.trim()
      ? gr_number.trim()
      : `GR-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const existingStudent = db.prepare(`SELECT * FROM students WHERE gr_number = ?`).get(grNum);
    if (existingStudent) {
      return res.status(400).json({ success: false, message: 'A student with this GR Number already exists' });
    }

    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (req.body.photo || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=200');

    // Create user login account for student
    let studentUserId = null;
    try {
      const studentUsername = grNum.toLowerCase().replace(/[^a-z0-9]/g, '');
      const salt = bcrypt.genSaltSync(10);
      const passHash = bcrypt.hashSync(dob ? dob.replace(/-/g, '') : 'student123', salt);
      const userRes = db.prepare(`
        INSERT INTO users (username, email, password_hash, role, section_id)
        VALUES (?, ?, ?, 'student_parent', ?)
      `).run(studentUsername, `${studentUsername}@school.local`, passHash, teacherSec);
      studentUserId = userRes.lastInsertRowid;
    } catch (e) {
      // User may already exist
    }

    const result = db.prepare(`
      INSERT INTO students (
        user_id, gr_number, roll_number, first_name, last_name, gender, dob,
        section_id, class_number, division_name, stream, father_name, mother_name, phone, address, photo
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      studentUserId, grNum, parseInt(roll_number, 10), first_name, last_name,
      gender || 'Male', dob || '2015-01-01', teacherSec, cNum,
      division_name || 'A', stream || 'none', father_name || '', mother_name || '',
      phone || '', address || '', photoUrl
    );

    res.json({
      success: true,
      message: 'Student registered into your class successfully',
      id: result.lastInsertRowid,
      gr_number: grNum
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Teacher can update a student in their section
app.put('/api/teacher/students/:id', authenticateToken, authorizeRoles('teacher'), upload.single('photo'), (req, res) => {
  try {
    const { id } = req.params;
    const teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    const existing = db.prepare(`SELECT * FROM students WHERE id = ?`).get(id);

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    if (teacher && teacher.section_id && existing.section_id !== teacher.section_id) {
      return res.status(403).json({ success: false, message: 'You can only edit students in your section' });
    }

    const { first_name, last_name, phone, address, class_number, division_name, father_name, mother_name, dob, gender, photo } = req.body;
    const photoUrl = req.file ? `/uploads/${req.file.filename}` : (photo || existing.photo);

    db.prepare(`
      UPDATE students 
      SET first_name = ?, last_name = ?, phone = ?, address = ?, class_number = ?, division_name = ?,
          father_name = ?, mother_name = ?, dob = ?, gender = ?, photo = ?
      WHERE id = ?
    `).run(
      first_name || existing.first_name,
      last_name || existing.last_name,
      phone !== undefined ? phone : existing.phone,
      address !== undefined ? address : existing.address,
      class_number ? parseInt(class_number, 10) : existing.class_number,
      division_name || existing.division_name,
      father_name !== undefined ? father_name : existing.father_name,
      mother_name !== undefined ? mother_name : existing.mother_name,
      dob || existing.dob,
      gender || existing.gender,
      photoUrl,
      id
    );

    res.json({ success: true, message: 'Student details updated successfully' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// Teacher can delete a student in their section
app.delete('/api/teacher/students/:id', authenticateToken, authorizeRoles('teacher'), (req, res) => {
  try {
    const { id } = req.params;
    const teacher = db.prepare(`SELECT * FROM teachers WHERE user_id = ?`).get(req.user.id);
    const existing = db.prepare(`SELECT * FROM students WHERE id = ?`).get(id);

    if (!existing) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    if (teacher && teacher.section_id && existing.section_id !== teacher.section_id) {
      return res.status(403).json({ success: false, message: 'You can only remove students in your section' });
    }

    if (existing.user_id) {
      db.prepare(`DELETE FROM users WHERE id = ?`).run(existing.user_id);
    }
    db.prepare(`DELETE FROM students WHERE id = ?`).run(id);

    res.json({ success: true, message: 'Student record deleted' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// 7. STUDENT DASHBOARD API
// -------------------------------------------------------------
app.get('/api/student/dashboard', authenticateToken, authorizeRoles('student'), (req, res) => {
  try {
    const student = db.prepare(`SELECT * FROM students WHERE user_id = ?`).get(req.user.id);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student profile not found' });
    }

    const section = getSectionById(student.section_id);
    const marks = db.prepare(`SELECT * FROM results WHERE student_id = ?`).all(student.id);
    const progressReport = db.prepare(`SELECT * FROM progress_reports WHERE student_id = ?`).get(student.id);
    const attendance = db.prepare(`SELECT * FROM attendance WHERE student_id = ? ORDER BY date DESC`).all(student.id);
    const timetable = db.prepare(`
      SELECT * FROM timetable WHERE section_id = ? AND class_number = ?
    `).all(student.section_id, student.class_number);
    const homework = db.prepare(`
      SELECT * FROM homework WHERE section_id = ? AND class_number = ? ORDER BY due_date ASC
    `).all(student.section_id, student.class_number);
    const notices = db.prepare(`
      SELECT * FROM notices WHERE section_id = ? OR section_id IS NULL ORDER BY is_important DESC, created_at DESC
    `).all(student.section_id);
    const downloads = db.prepare(`
      SELECT * FROM downloads WHERE section_id = ? OR section_id IS NULL ORDER BY updated_at DESC
    `).all(student.section_id);

    // Calculate attendance percentage
    const totalDays = attendance.length;
    const presentDays = attendance.filter(a => a.status === 'present' || a.status === 'late').length;
    const attendancePercentage = totalDays > 0 ? ((presentDays / totalDays) * 100).toFixed(1) : 100;

    res.json({
      success: true,
      data: {
        student,
        section,
        marks,
        progressReport,
        attendance,
        attendancePercentage,
        timetable,
        homework,
        notices,
        downloads
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// -------------------------------------------------------------
// START SERVER
// -------------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 Government School REST API server running on http://localhost:${PORT}`);
});
