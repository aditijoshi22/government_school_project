import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import schoolConfig from '../shared/school.config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const outputDir = path.join(__dirname, 'uploads', 'notices');
const tempHtmlDir = path.join(__dirname, '.tmp_pdf_html');

fs.mkdirSync(outputDir, { recursive: true });
fs.mkdirSync(tempHtmlDir, { recursive: true });

function findBrowserExecutable() {
  const candidates = [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('Could not find Chrome or Edge executable for PDF generation.');
}

function wrapHtml({ refNo, dateStr, categoryLabel, sectionLabel, titleEn, titleMr, bodyHtml }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <style>
    @page {
      size: A4;
      margin: 14mm 14mm 16mm 14mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: "Segoe UI", "Nirmala UI", "Noto Sans Devanagari", Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 0;
      font-size: 11.5px;
      line-height: 1.5;
    }
    .header {
      border-bottom: 3px solid #0f172a;
      padding-bottom: 10px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
    }
    .header-left h1 {
      margin: 0;
      font-size: 16px;
      color: #0f172a;
      letter-spacing: 0.2px;
    }
    .header-left .sub {
      margin: 2px 0 0;
      font-size: 11px;
      color: #b45309;
      font-weight: 700;
    }
    .header-left .addr {
      margin: 2px 0 0;
      font-size: 10px;
      color: #475569;
    }
    .badge-box {
      text-align: right;
      font-size: 10px;
      color: #334155;
      white-space: nowrap;
    }
    .cat-pill {
      display: inline-block;
      background: #fef3c7;
      color: #92400e;
      border: 1px solid #f59e0b;
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 700;
      font-size: 9.5px;
      text-transform: uppercase;
      margin-bottom: 4px;
    }
    .title-banner {
      background: #f8fafc;
      border-left: 4px solid #d97706;
      padding: 10px 12px;
      margin-bottom: 14px;
      border-radius: 4px;
    }
    .title-banner h2 {
      margin: 0 0 3px;
      font-size: 14px;
      color: #0f172a;
    }
    .title-banner .mr {
      margin: 0;
      font-size: 12px;
      color: #334155;
      font-weight: 600;
    }
    h3 {
      font-size: 12px;
      color: #0f172a;
      margin: 14px 0 6px;
      padding-bottom: 3px;
      border-bottom: 1px solid #cbd5e1;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    p { margin: 5px 0; }
    ul, ol { margin: 5px 0 8px 18px; padding: 0; }
    li { margin-bottom: 4px; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px;
      font-size: 10.5px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background: #0f172a;
      color: #fbbf24;
      font-weight: 700;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    .info-box {
      background: #fffbeb;
      border: 1px solid #fcd34d;
      border-radius: 6px;
      padding: 8px 12px;
      margin: 10px 0;
    }
    .consent-box {
      border: 1.5px dashed #475569;
      border-radius: 6px;
      padding: 10px 12px;
      margin-top: 12px;
      background: #fafafa;
    }
    .footer-sign {
      margin-top: 22px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      font-size: 10.5px;
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
    }
    .sign-block {
      text-align: center;
    }
    .sign-line {
      font-weight: 700;
      color: #0f172a;
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      <h1>${schoolConfig.projectShortName} — Government Ashram School &amp; Junior College</h1>
      <p class="sub">${schoolConfig.nameMarathi} | ${schoolConfig.name}</p>
      <p class="addr">${schoolConfig.contact.address} • Phone: ${schoolConfig.contact.phone} • Email: ${schoolConfig.contact.email}</p>
    </div>
    <div class="badge-box">
      <div class="cat-pill">${categoryLabel}</div><br/>
      <strong>Ref No:</strong> ${refNo}<br/>
      <strong>Date:</strong> ${dateStr}<br/>
      <strong>Target:</strong> ${sectionLabel}
    </div>
  </div>

  <div class="title-banner">
    <h2>${titleEn}</h2>
    <p class="mr">${titleMr}</p>
  </div>

  ${bodyHtml}

  <div class="footer-sign">
    <div>
      <strong>Office Hours:</strong> ${schoolConfig.contact.officeHours}<br/>
      <span style="color:#64748b;">Official Circular — Issued for Students, Parents &amp; Faculty</span>
    </div>
    <div class="sign-block">
      <div style="height:22px;"></div>
      <div class="sign-line">${schoolConfig.principal.name}</div>
      <div>Principal / मुख्याध्यापिका</div>
    </div>
  </div>
</body>
</html>`;
}

export const PDF_SPECS = [
  {
    filename: 'mahadbt_vjnt_scholarship_guide_2026.pdf',
    refNo: 'SCH/2026-27/01',
    dateStr: '02 Dec 2026',
    categoryLabel: 'Scholarship Guide',
    sectionLabel: 'Junior College (Class 11–12)',
    titleEn: 'MahaDBT & VJNT Post-Matric Scholarship 2026-27 — Registration & Document Guide',
    titleMr: 'महाडीबीटी (MahaDBT) व वि.जा.भ.ज. मॅट्रिकोत्तर शिष्यवृत्ती २०२६-२७ — नोंदणी व कागदपत्रे मार्गदर्शिका',
    bodyHtml: `
      <div class="info-box">
        <strong>Last Date for Online Submission:</strong> 20th December 2026 &nbsp;|&nbsp;
        <strong>Official Portal:</strong> https://mahadbt.maharashtra.gov.in &nbsp;|&nbsp;
        <strong>School Desk Timing:</strong> 10:30 AM – 4:00 PM (Office Room 1)
      </div>

      <h3>1. Step-by-Step Online Registration &amp; Renewal Process</h3>
      <ol>
        <li><strong>Aadhaar &amp; Bank NPCI Seeding Check:</strong> Ensure your bank account is active and seeded with your Aadhaar number (NPCI mapping) at your bank branch or via UIDAI portal.</li>
        <li><strong>Portal Login / New Applicant Registration:</strong> Visit <em>mahadbt.maharashtra.gov.in</em>. Existing students use "Applicant Login" for Renewal; new Class 11 students click "New Applicant Registration" and complete Aadhaar OTP e-KYC.</li>
        <li><strong>Profile &amp; Academic Update:</strong> Enter Personal Details, Address, Income Details, Caste Certificate details, and Current Course (Class 11 or Class 12 — Arts / Commerce / Science) with 2026-27 admission receipt / Bonafide.</li>
        <li><strong>Scheme Selection:</strong> Select the applicable scheme under <em>VJNT, OBC &amp; SBC Welfare Department</em> or <em>Social Justice Department</em> (e.g., Post-Matric Scholarship to VJNT Students / Tuition Fee &amp; Exam Fee Waiver).</li>
        <li><strong>Upload Documents &amp; Submit:</strong> Upload clear scanned PDFs/JPGs of all mandatory documents, verify preview carefully, click <strong>Apply</strong>, and download the submitted Application Form PDF.</li>
        <li><strong>School Verification Submission:</strong> Submit 1 printed copy of the MahaDBT Application Form along with self-attested document copies to the Junior College Scholarship Clerk by <strong>20th December 2026</strong>.</li>
      </ol>

      <h3>2. Mandatory Documents Checklist (Self-Attested Copies)</h3>
      <table>
        <thead>
          <tr><th>Sr.</th><th>Document Name</th><th>Notes / Validity Requirement</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>Aadhaar Card &amp; Bank Passbook (First Page)</td><td>Student name &amp; IFSC clearly visible; NPCI Aadhaar seeding mandatory</td></tr>
          <tr><td>2</td><td>Caste Certificate &amp; Caste Validity (if applicable)</td><td>Issued by Competent Authority (Tehsildar / SDO)</td></tr>
          <tr><td>3</td><td>Annual Family Income Certificate (FY 2025-26)</td><td>Valid Tehsildar Income Certificate (Original + 1 copy)</td></tr>
          <tr><td>4</td><td>Previous Year Marksheet (Class 10 / Class 11)</td><td>Passed marksheet + Leaving Certificate (TC) copy for Class 11</td></tr>
          <tr><td>5</td><td>Bonafide Certificate &amp; Fee Receipt (2026-27)</td><td>Collect signed Bonafide from Junior College Office</td></tr>
          <tr><td>6</td><td>Ration Card &amp; Declaration Form (Self-Declaration)</td><td>For family size &amp; non-hosteller / hosteller status</td></tr>
        </tbody>
      </table>

      <h3>3. Common Mistakes to Avoid</h3>
      <ul>
        <li>Do not use a joint bank account without student as primary holder or inactive minor account with transaction limits.</li>
        <li>Ensure spelling of student name on Aadhaar, Marksheet, and Bank Passbook matches before final submission.</li>
      </ul>
    `
  },
  {
    filename: 'class5_8_scholarship_nmms_guide_2026.pdf',
    refNo: 'SCH/2026-27/02',
    dateStr: '02 Dec 2026',
    categoryLabel: 'Scholarship & NMMS',
    sectionLabel: 'Class 5 & Class 8 (Secondary)',
    titleEn: 'Class 5 & 8 State Scholarship and NMMS Exam — Registration & Syllabus Guide',
    titleMr: 'इयत्ता ५ वी व ८ वी शासकीय शिष्यवृत्ती व NMMS परीक्षा — नोंदणी व अभ्यासक्रम माहितीपत्रक',
    bodyHtml: `
      <div class="info-box">
        <strong>School Form Submission Deadline:</strong> 18th December 2026 &nbsp;|&nbsp;
        <strong>Daily Free Coaching:</strong> 4:00 PM – 5:00 PM (Room No. 6) &nbsp;|&nbsp;
        <strong>Section Head:</strong> Shri. Gajanan V. Kulkarni
      </div>

      <h3>1. Eligibility &amp; Exam Overview</h3>
      <table>
        <thead>
          <tr><th>Examination</th><th>Eligible Class</th><th>Key Eligibility</th><th>Scholarship Benefit</th></tr>
        </thead>
        <tbody>
          <tr><td>Pre-Upper Primary Scholarship (PUP)</td><td>Class 5</td><td>Regular student of Govt. / Aided school; age limit per MSCE norms</td><td>Monthly state merit scholarship (Class 6–8)</td></tr>
          <tr><td>Pre-Secondary Scholarship (PSS)</td><td>Class 8</td><td>Regular Class 8 student</td><td>Monthly state merit scholarship (Class 9–10)</td></tr>
          <tr><td>NMMS (National Means-cum-Merit)</td><td>Class 8</td><td>55%+ in Class 7 (50% for SC/ST/VJNT); Parental income &le; ₹3.50 Lakh/yr</td><td>₹12,000 per year (Class 9 to Class 12)</td></tr>
        </tbody>
      </table>

      <h3>2. Examination Paper Pattern</h3>
      <table>
        <thead>
          <tr><th>Exam</th><th>Paper I</th><th>Paper II</th><th>Duration</th></tr>
        </thead>
        <tbody>
          <tr><td>Class 5 &amp; 8 State Scholarship</td><td>First Language (Marathi) &amp; Mathematics — 75 Qs (150 Marks)</td><td>Third Language (English) &amp; Intelligence Test — 75 Qs (150 Marks)</td><td>90 Mins each paper</td></tr>
          <tr><td>NMMS (Class 8)</td><td>Mental Ability Test (MAT) — 90 Qs (90 Marks)</td><td>Scholastic Aptitude Test (SAT: Science, Social Sci, Maths) — 90 Qs (90 Marks)</td><td>90 Mins each paper</td></tr>
        </tbody>
      </table>

      <h3>3. How to Register Through School</h3>
      <ol>
        <li>Collect the registration verification slip from your Class Teacher (Class 5 or Class 8).</li>
        <li>Submit <strong>2 recent passport-size photographs</strong>, <strong>Aadhaar Card copy</strong>, <strong>Caste Certificate copy</strong>, and <strong>Bank Passbook copy</strong> (with parent income certificate for NMMS).</li>
        <li>Verify your name, mother's name, and date of birth on the school online draft before <strong>18th December 2026</strong>.</li>
      </ol>
    `
  },
  {
    filename: 'ptm_primary_section_circular_dec2026.pdf',
    refNo: 'PTM/PRI/2026/04',
    dateStr: '01 Dec 2026',
    categoryLabel: 'Parent-Teacher Meeting',
    sectionLabel: 'Primary Section (Class 1–4)',
    titleEn: 'Primary Section Parent-Teacher Meeting (PTM) — Schedule & Agenda',
    titleMr: 'प्राथमिक विभाग पालक-शिक्षक सभा (PTM) — वेळापत्रक व कार्यसूची',
    bodyHtml: `
      <div class="info-box">
        <strong>Meeting Date:</strong> Saturday, 12th December 2026 &nbsp;|&nbsp;
        <strong>Time:</strong> 10:00 AM – 1:00 PM &nbsp;|&nbsp;
        <strong>Venue:</strong> Primary School Hall (Adarsh V.J.N.T. Primary Ashram School)
      </div>

      <h3>1. Class-Wise Reporting Slots &amp; Classrooms</h3>
      <table>
        <thead>
          <tr><th>Class &amp; Division</th><th>Time Slot</th><th>Classroom / Hall</th><th>Class Coordinator</th></tr>
        </thead>
        <tbody>
          <tr><td>Class 1 (Div A &amp; B)</td><td>10:00 AM – 10:45 AM</td><td>Room No. 1 (Ground Floor)</td><td>Primary Faculty — Class 1</td></tr>
          <tr><td>Class 2 (Div A &amp; B)</td><td>10:45 AM – 11:30 AM</td><td>Room No. 2 (Ground Floor)</td><td>Primary Faculty — Class 2</td></tr>
          <tr><td>Class 3 (Div A &amp; B)</td><td>11:30 AM – 12:15 PM</td><td>Room No. 3 (Ground Floor)</td><td>Primary Faculty — Class 3</td></tr>
          <tr><td>Class 4 (Div A &amp; B)</td><td>12:15 PM – 01:00 PM</td><td>Room No. 4 (Ground Floor)</td><td>Primary Faculty — Class 4</td></tr>
        </tbody>
      </table>

      <h3>2. Key Agenda Items</h3>
      <ul>
        <li>Distribution &amp; review of First Term Descriptive Progress Cards (Reading, Writing, Numeracy, Art &amp; Discipline Grades).</li>
        <li>Discussion on Foundational Literacy &amp; Numeracy (FLN / NIPUN Bharat) reading levels and home practice support.</li>
        <li>Review of daily attendance, winter uniform readiness, and PM POSHAN Mid-Day Meal nutrition feedback.</li>
        <li>Collection of APAAR ID parent consent forms and verification of student Aadhaar/parent mobile numbers.</li>
      </ul>

      <h3>3. Instructions for Parents</h3>
      <ol>
        <li>Please bring the student's School Diary and Aadhaar Card photocopy (if APAAR KYC is pending).</li>
        <li>Parents are requested to adhere to their allotted time slot to ensure individual attention for every child.</li>
      </ol>
    `
  },
  {
    filename: 'ptm_secondary_jrcollege_circular_dec2026.pdf',
    refNo: 'PTM/SEC-JC/2026/05',
    dateStr: '01 Dec 2026',
    categoryLabel: 'Parent-Teacher Meeting',
    sectionLabel: 'Secondary & Junior College (Class 5–12)',
    titleEn: 'Combined Parent-Teacher Meeting (Class 5 to 12) — Schedule & Academic Agenda',
    titleMr: 'संयुक्त पालक-शिक्षक सभा (इयत्ता ५ वी ते १२ वी) — वेळापत्रक व चर्चा विषय',
    bodyHtml: `
      <div class="info-box">
        <strong>Meeting Date:</strong> Saturday, 19th December 2026 &nbsp;|&nbsp;
        <strong>Time:</strong> 10:30 AM – 1:30 PM &nbsp;|&nbsp;
        <strong>Campus:</strong> Secondary &amp; Junior College Wing, Wadgaon
      </div>

      <h3>1. Section-Wise Meeting Schedule</h3>
      <table>
        <thead>
          <tr><th>Classes</th><th>Time Slot</th><th>Venue</th><th>In-Charge</th></tr>
        </thead>
        <tbody>
          <tr><td>Class 5, 6 &amp; 7</td><td>10:30 AM – 11:30 AM</td><td>Respective Classrooms (Rooms 5–7)</td><td>Class Teachers &amp; Shri. G. V. Kulkarni</td></tr>
          <tr><td>Class 8 &amp; 9</td><td>11:30 AM – 12:30 PM</td><td>Rooms 8–9 &amp; Science Hall</td><td>Secondary Faculty</td></tr>
          <tr><td>Class 10 (SSC Board Batch)</td><td>11:00 AM – 12:30 PM</td><td>Main Auditorium</td><td>Principal &amp; SSC Board Cell</td></tr>
          <tr><td>Class 11 &amp; 12 (Jr. College)</td><td>12:00 PM – 01:30 PM</td><td>Junior College Wing</td><td>Dr. Anil K. Shinde (Vice Principal)</td></tr>
        </tbody>
      </table>

      <h3>2. Key Discussion Points</h3>
      <ul>
        <li><strong>Unit Test II Performance:</strong> Review of subject-wise marks and remedial action plan for weak subjects.</li>
        <li><strong>Class 10 &amp; 12 Board Readiness:</strong> Mandatory Preliminary Exam attendance, practical journal completion (by 22 Dec), and Board Hall Ticket verification.</li>
        <li><strong>75% Attendance &amp; Ashram Hostel Discipline:</strong> Strict compliance with Maharashtra State Board attendance rules.</li>
        <li><strong>Scholarship &amp; DBT Status:</strong> Final check on MahaDBT, Class 5/8 Scholarship, NMMS, and Savitribai Phule Scholarship KYC.</li>
      </ul>

      <div class="consent-box">
        <strong>Parent Attendance Acknowledgement Slip (To be signed at PTM):</strong><br/>
        Student Name: ______________________________ &nbsp;&nbsp; Class / Div: _________ &nbsp;&nbsp; Roll No: ______<br/>
        Parent Name &amp; Mobile: ________________________ &nbsp;&nbsp; Parent Signature: ___________________
      </div>
    `
  },
  {
    filename: 'savitribai_phule_girl_scholarship_kyc_2026.pdf',
    refNo: 'SCH/GIRL/2026/03',
    dateStr: '30 Nov 2026',
    categoryLabel: 'Girl Child Scholarship',
    sectionLabel: 'Secondary Section (Girl Students)',
    titleEn: 'Krantijyoti Savitribai Phule Girl Child Scholarship — Attendance & Bank KYC Guide',
    titleMr: 'क्रांतिज्योती सावित्रीबाई फुले कन्या शिष्यवृत्ती — उपस्थिती व बँक KYC मार्गदर्शिका',
    bodyHtml: `
      <div class="info-box">
        <strong>KYC Submission Deadline:</strong> 15th December 2026 &nbsp;|&nbsp;
        <strong>Mode of Payment:</strong> Direct Benefit Transfer (DBT) to Student Bank Account
      </div>

      <h3>1. Scheme Eligibility Criteria</h3>
      <ul>
        <li>Applicable to eligible girl students studying in <strong>Classes 5 to 10</strong> of Government / ZP / Ashram schools.</li>
        <li>Minimum <strong>75% monthly classroom attendance</strong> is mandatory for DBT incentive release.</li>
        <li>Student must have an active individual (or student-first) savings bank account linked with Aadhaar.</li>
      </ul>

      <h3>2. Required Documents for KYC Verification</h3>
      <table>
        <thead>
          <tr><th>Sr.</th><th>Document</th><th>Purpose</th></tr>
        </thead>
        <tbody>
          <tr><td>1</td><td>Bank Passbook Front Page Copy</td><td>Verify Account No., IFSC Code, and Student Name</td></tr>
          <tr><td>2</td><td>Student Aadhaar Card Copy</td><td>DBT Aadhaar seeding verification</td></tr>
          <tr><td>3</td><td>Attendance Verification Slip</td><td>Signed by Class Teacher confirming &ge; 75% attendance</td></tr>
          <tr><td>4</td><td>Parent Mobile Number</td><td>For DBT SMS alerts</td></tr>
        </tbody>
      </table>

      <h3>3. Submission Procedure</h3>
      <p>Submit all stapled photocopies with Student GR Number and Class written on top right corner to the <strong>School Office (Scholarship Desk)</strong> on or before <strong>15th December 2026</strong>.</p>
    `
  },
  {
    filename: 'ssc_hsc_prelim_exam_timetable_2027.pdf',
    refNo: 'EXAM/BOARD/2026-27/06',
    dateStr: '29 Nov 2026',
    categoryLabel: 'Board & Prelim Exam',
    sectionLabel: 'Class 10 (SSC) & Class 12 (HSC)',
    titleEn: 'Class 10 (SSC) & Class 12 (HSC) Preliminary Examination & Practical Schedule (Jan 2027)',
    titleMr: 'इयत्ता १० वी (SSC) व १२ वी (HSC) पूर्वपरीक्षा व प्रात्यक्षिक परीक्षा वेळापत्रक (जानेवारी २०२७)',
    bodyHtml: `
      <div class="info-box">
        <strong>Journal &amp; Practical Submission Last Date:</strong> 22nd December 2026 &nbsp;|&nbsp;
        <strong>Prelim Exam Dates:</strong> 5th Jan – 15th Jan 2027 &nbsp;|&nbsp;
        <strong>Time:</strong> 10:30 AM – 1:30 PM
      </div>

      <h3>1. Preliminary Examination Timetable (January 2027)</h3>
      <table>
        <thead>
          <tr><th>Date &amp; Day</th><th>Class 10 (SSC)</th><th>Class 12 (HSC Science)</th><th>Class 12 (HSC Commerce / Arts)</th></tr>
        </thead>
        <tbody>
          <tr><td>05 Jan 2027 (Tue)</td><td>Marathi (First Language)</td><td>English</td><td>English</td></tr>
          <tr><td>07 Jan 2027 (Thu)</td><td>Hindi / Sanskrit</td><td>Marathi / IT</td><td>Marathi / IT</td></tr>
          <tr><td>09 Jan 2027 (Sat)</td><td>English</td><td>Physics</td><td>Book-keeping &amp; Acc. / History</td></tr>
          <tr><td>11 Jan 2027 (Mon)</td><td>Mathematics Part I (Algebra)</td><td>Chemistry</td><td>Economics / Political Science</td></tr>
          <tr><td>12 Jan 2027 (Tue)</td><td>Mathematics Part II (Geometry)</td><td>Mathematics &amp; Statistics</td><td>OCM / Geography</td></tr>
          <tr><td>14 Jan 2027 (Thu)</td><td>Science &amp; Technology I &amp; II</td><td>Biology</td><td>Secretarial Practice / Sociology</td></tr>
          <tr><td>15 Jan 2027 (Fri)</td><td>Social Sciences (History &amp; Geo)</td><td>Practical Verification</td><td>Project / Oral Assessment</td></tr>
        </tbody>
      </table>

      <h3>2. Mandatory Board Compliance Rules</h3>
      <ul>
        <li>All Science practical journals, Commerce/Arts projects, and SSC internal assignment notebooks must be certified by subject teachers on or before <strong>22nd December 2026</strong>.</li>
        <li>Students must report 20 minutes prior to examination start in complete school uniform with School ID card.</li>
        <li>Preliminary exam marks are crucial for internal assessment feedback before final MSBSHSE Board Exams.</li>
      </ul>
    `
  },
  {
    filename: 'apaar_id_consent_and_uniform_circular_2026.pdf',
    refNo: 'SCHM/2026/07',
    dateStr: '28 Nov 2026',
    categoryLabel: 'Govt. Scheme & APAAR',
    sectionLabel: 'All Sections (Class 1–12)',
    titleEn: 'APAAR ID Parent Consent Form & Free Winter Sweater / Uniform Distribution Schedule',
    titleMr: 'APAAR ID पालक संमतीपत्र व मोफत हिवाळी स्वेटर / गणवेश वाटप वेळापत्रक',
    bodyHtml: `
      <div class="info-box">
        <strong>Consent Form Deadline:</strong> 14th December 2026 &nbsp;|&nbsp;
        <strong>Winter Kit Distribution:</strong> 15th – 18th December 2026 (Classes 1 to 8)
      </div>

      <h3>1. About APAAR ID (One Nation One Student ID)</h3>
      <p>As per Ministry of Education (MoE) &amp; Maharashtra State UDISE+ guidelines, every student is allotted a 12-digit lifelong <strong>APAAR (Automated Permanent Academic Account Registry) ID</strong> linked with DigiLocker to store academic marksheets, scholarships, and transfer certificates securely.</p>

      <h3>2. Winter Sweater &amp; Second Uniform Distribution Schedule</h3>
      <table>
        <thead>
          <tr><th>Date</th><th>Classes</th><th>Items Distributed</th><th>Time &amp; Venue</th></tr>
        </thead>
        <tbody>
          <tr><td>15 Dec 2026</td><td>Class 1 &amp; Class 2</td><td>Winter Sweater + 2nd Uniform Set</td><td>11:00 AM — Primary Store Room</td></tr>
          <tr><td>16 Dec 2026</td><td>Class 3 &amp; Class 4</td><td>Winter Sweater + 2nd Uniform Set</td><td>11:00 AM — Primary Store Room</td></tr>
          <tr><td>17 Dec 2026</td><td>Class 5 &amp; Class 6</td><td>Winter Sweater + Shoes/Uniform</td><td>02:00 PM — Ashram Hostel Hall</td></tr>
          <tr><td>18 Dec 2026</td><td>Class 7 &amp; Class 8</td><td>Winter Sweater + Shoes/Uniform</td><td>02:00 PM — Ashram Hostel Hall</td></tr>
        </tbody>
      </table>

      <div class="consent-box">
        <strong>APAAR ID PARENT / GUARDIAN CONSENT FORM (Submit to Class Teacher by 14 Dec 2026)</strong><br/><br/>
        I, Shri/Smt. __________________________________________, parent/guardian of Master/Kumari __________________________________________ (Class: ______ Div: ____ GR No: ____________), hereby give my voluntary consent to share my ward's Aadhaar details, Date of Birth, and Gender with UDISE+ / Ministry of Education solely for generating and linking the <strong>APAAR ID</strong>.<br/><br/>
        Aadhaar Number (Last 4 Digits): XXXX-XXXX-________ &nbsp;&nbsp;|&nbsp;&nbsp; Parent Mobile: ____________________<br/><br/>
        Date: ____/12/2026 &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; <strong>Signature of Parent / Guardian:</strong> _______________________
      </div>
    `
  },
  {
    filename: 'unit_test_2_timetable_dec2026.pdf',
    refNo: 'EXAM/UT2/2026/08',
    dateStr: '27 Nov 2026',
    categoryLabel: 'Exam Timetable',
    sectionLabel: 'All Sections (Class 1–11)',
    titleEn: 'Second Unit Test & Winter Periodic Assessment Timetable (14th – 18th December 2026)',
    titleMr: 'द्वितीय घटक चाचणी व हिवाळी मूल्यमापन परीक्षा वेळापत्रक (१४ ते १८ डिसेंबर २०२६)',
    bodyHtml: `
      <div class="info-box">
        <strong>Exam Timing:</strong> 10:30 AM – 12:30 PM Daily &nbsp;|&nbsp;
        <strong>Regular Classes:</strong> 1:00 PM onwards after paper &nbsp;|&nbsp;
        <strong>Marks:</strong> 20 Marks (Secondary) / Descriptive Assessment (Primary)
      </div>

      <h3>1. Combined Subject-Wise Timetable</h3>
      <table>
        <thead>
          <tr><th>Date &amp; Day</th><th>Primary (Class 1–4)</th><th>Secondary (Class 5–10)</th><th>Junior College (Class 11)</th></tr>
        </thead>
        <tbody>
          <tr><td>14 Dec 2026 (Mon)</td><td>Marathi (Oral + Written)</td><td>Marathi (First Language)</td><td>English</td></tr>
          <tr><td>15 Dec 2026 (Tue)</td><td>English</td><td>Hindi / Sanskrit</td><td>Marathi / IT</td></tr>
          <tr><td>16 Dec 2026 (Wed)</td><td>Mathematics</td><td>English</td><td>Physics / Acc. / History</td></tr>
          <tr><td>17 Dec 2026 (Thu)</td><td>Environmental Studies (EVS)</td><td>Mathematics</td><td>Chemistry / Eco. / Pol. Sci.</td></tr>
          <tr><td>18 Dec 2026 (Fri)</td><td>Art, Craft &amp; Reading Skill</td><td>Science &amp; Social Sciences</td><td>Maths / Bio / OCM / Geo</td></tr>
        </tbody>
      </table>

      <h3>2. Important Instructions for Students</h3>
      <ul>
        <li>Attendance for all Unit Test papers is compulsory. Marks will be reflected in the Winter PTM progress report.</li>
        <li>Students must bring their own blue/black pens, geometry box, and writing pad. Borrowing inside the exam hall is not permitted.</li>
      </ul>
    `
  },
  {
    filename: 'rbsk_health_camp_pm_poshan_menu_2026.pdf',
    refNo: 'HLTH/POSHAN/2026/09',
    dateStr: '26 Nov 2026',
    categoryLabel: 'Health & Nutrition',
    sectionLabel: 'Primary & Secondary Sections',
    titleEn: 'RBSK Free Health Check-up Camp (10th Dec) & PM POSHAN Weekly Mid-Day Meal Menu',
    titleMr: 'राष्ट्रीय बाल स्वास्थ्य कार्यक्रम (RBSK) आरोग्य शिबिर (१० डिसेंबर) व पीएम पोषण साप्ताहिक आहार',
    bodyHtml: `
      <div class="info-box">
        <strong>Health Camp Date:</strong> Thursday, 10th December 2026 &nbsp;|&nbsp;
        <strong>Time:</strong> 10:00 AM – 4:00 PM &nbsp;|&nbsp;
        <strong>Medical Team:</strong> Taluka Rural Hospital RBSK Unit, Digras
      </div>

      <h3>1. RBSK Medical Check-Up Parameters &amp; Schedule</h3>
      <ul>
        <li><strong>Screening Includes:</strong> Height &amp; Weight BMI, Vision / Eye Check-up, Dental Screening, Hemoglobin (Anemia) test, and General Physical Check-up.</li>
        <li><strong>Morning Session (10:00 AM – 1:00 PM):</strong> Primary Section (Class 1 to 4).</li>
        <li><strong>Afternoon Session (1:30 PM – 4:00 PM):</strong> Secondary Section (Class 5 to 10).</li>
        <li>Parents will receive individual Health Cards if any follow-up spectacles, iron supplements, or referral treatment is recommended.</li>
      </ul>

      <h3>2. Updated PM POSHAN Weekly Mid-Day Meal Menu (Winter 2026)</h3>
      <table>
        <thead>
          <tr><th>Day</th><th>Hot Cooked Meal</th><th>Supplementary Nutrition</th></tr>
        </thead>
        <tbody>
          <tr><td>Monday</td><td>Masale Bhat (Vegetable Pulao) + Moong Dal</td><td>Seasonal Fruit (Banana / Guava)</td></tr>
          <tr><td>Tuesday</td><td>Khichdi + Sprouted Matki Usal</td><td>Boiled Egg / Chikki</td></tr>
          <tr><td>Wednesday</td><td>Rice + Tur Dal Varan + Leafy Vegetable</td><td>Jaggery-Peanut Laddu</td></tr>
          <tr><td>Thursday</td><td>Wheat Chapati / Bhakri + Mix Veg + Dal</td><td>Sprouted Chana Salad</td></tr>
          <tr><td>Friday</td><td>Palak Khichdi + Besan Pitla</td><td>Seasonal Fruit</td></tr>
          <tr><td>Saturday</td><td>Sweet Lapsi / Pulao + Chana Dal Curry</td><td>Soybean / Peanut Supplement</td></tr>
        </tbody>
      </table>
    `
  },
  {
    filename: 'winter_break_science_exhibition_2027.pdf',
    refNo: 'EVT/CAL/2026-27/10',
    dateStr: '25 Nov 2026',
    categoryLabel: 'Holiday & Event Circular',
    sectionLabel: 'All Sections (Class 1–12)',
    titleEn: 'Winter Break Circular, Savitribai Phule Jayanti & Taluka Science Exhibition Guidelines',
    titleMr: 'हिवाळी सुट्टी, क्रांतिज्योती सावित्रीबाई फुले जयंती व तालुका विज्ञान प्रदर्शन २०२७ सूचना',
    bodyHtml: `
      <div class="info-box">
        <strong>Christmas Holiday:</strong> 25th December 2026 &nbsp;|&nbsp;
        <strong>Science Exhibition &amp; Balika Din:</strong> 3rd January 2027 &nbsp;|&nbsp;
        <strong>Model Registration Deadline:</strong> 21st December 2026
      </div>

      <h3>1. Holiday &amp; Celebration Calendar</h3>
      <table>
        <thead>
          <tr><th>Date</th><th>Occasion / Event</th><th>School Status / Timings</th></tr>
        </thead>
        <tbody>
          <tr><td>25 Dec 2026 (Fri)</td><td>Christmas Holiday</td><td>School Closed</td></tr>
          <tr><td>26 Dec 2026 (Sat)</td><td>Regular Academic Classes Resume</td><td>Normal School Hours (10:00 AM – 4:30 PM)</td></tr>
          <tr><td>01 Jan 2027 (Fri)</td><td>New Year Assembly &amp; Clean Campus Drive</td><td>Regular School Hours</td></tr>
          <tr><td>03 Jan 2027 (Sun/Obs.)</td><td>Krantijyoti Savitribai Phule Jayanti (Balika Din) &amp; Science Exhibition</td><td>9:30 AM – 2:00 PM (All Students &amp; Parents Invited)</td></tr>
        </tbody>
      </table>

      <h3>2. Taluka-Level Science Exhibition Project Guidelines</h3>
      <ul>
        <li><strong>Eligible Groups:</strong> Junior Group (Class 6–8) and Senior Group (Class 9–12).</li>
        <li><strong>Suggested Themes:</strong> Eco-friendly Agriculture, Water Conservation, Renewable Energy, Digital Village Tools, and Health &amp; Hygiene.</li>
        <li>Submit team names (max 2 students per working model) and brief 1-page synopsis to the <strong>Science Department</strong> by <strong>21st December 2026</strong>.</li>
      </ul>
    `
  }
];

function generateAllPdfs() {
  const browserPath = findBrowserExecutable();
  console.log(`🖨️ Using browser binary: ${browserPath}`);

  const results = [];
  for (const spec of PDF_SPECS) {
    const html = wrapHtml(spec);
    const htmlPath = path.join(tempHtmlDir, spec.filename.replace(/\.pdf$/, '.html'));
    const pdfPath = path.join(outputDir, spec.filename);

    fs.writeFileSync(htmlPath, html, 'utf8');
    const fileUrl = 'file:///' + htmlPath.replace(/\\/g, '/');

    execFileSync(browserPath, [
      '--headless=new',
      '--disable-gpu',
      '--no-sandbox',
      '--no-pdf-header-footer',
      `--print-to-pdf=${pdfPath}`,
      fileUrl
    ], { stdio: 'ignore' });

    const sizeKB = (fs.statSync(pdfPath).size / 1024).toFixed(1);
    console.log(`  ✅ Generated ${spec.filename} (${sizeKB} KB)`);
    results.push({ filename: spec.filename, sizeKB });
  }

  fs.rmSync(tempHtmlDir, { recursive: true, force: true });
  return results;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const generated = generateAllPdfs();
  console.log(`🎉 Generated ${generated.length} official notice PDFs in server/uploads/notices/`);
}
