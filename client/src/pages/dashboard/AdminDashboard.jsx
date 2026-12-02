import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import SectionTabs from '../../components/ui/SectionTabs';
import StatCard from '../../components/ui/StatCard';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/common/Modal';
import { SECTIONS_CONFIG, getSectionById, getSectionName } from '@shared/sections.config';
import {
  Users, GraduationCap, FileText, Bell, CheckCircle, XCircle,
  Plus, Sparkles, UserPlus, Edit, Trash2, Camera, Phone, Mail,
  Briefcase, Award, BookOpen
} from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { formatLocalizedNumber, formatLocalizedDate, getLocalizedText } from '../../utils/bilingual';
import DashboardLoadingSkeleton from '../../components/common/DashboardLoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { useRealtimeNotices } from '../../hooks/useRealtimeNotices';
import { getNoticeCategoryMeta } from '../../utils/noticeCategories';

export default function AdminDashboard({ user }) {
  const { t, i18n } = useTranslation(['dashboard', 'common', 'sections']);
  const { showFirebaseSync, showError } = useToast();
  const isSuperAdmin = user?.role === 'super_admin' || user?.role === 'admin';
  const defaultTab = isSuperAdmin ? 'overview' : (user?.section_id || 'primary');

  const [activeTab, setActiveTab] = useState(defaultTab);
  const [subTab, setSubTab] = useState('overview'); // 'overview' | 'students' | 'teachers' | 'admissions' | 'notices'
  const [stats, setStats] = useState(null);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [admissions, setAdmissions] = useState([]);
  const [noticesList, setNoticesList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Student Form & Modal State
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({
    first_name: '',
    last_name: '',
    gr_number: '',
    roll_number: '1',
    section_id: 'primary',
    class_number: '1',
    division_name: 'A',
    stream: 'none',
    gender: 'Male',
    dob: '2015-01-01',
    father_name: '',
    mother_name: '',
    phone: '',
    address: '',
    photoFile: null,
    photoPreview: ''
  });

  // Teacher Form & Modal State
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  const [teacherForm, setTeacherForm] = useState({
    full_name: '',
    employee_id: '',
    email: '',
    username: '',
    password: '',
    section_id: 'primary',
    assigned_class: '1',
    designation: 'Assistant Teacher',
    qualification: '',
    education: '',
    experience: '',
    phone: '',
    department: 'General',
    photoFile: null,
    photoPreview: ''
  });

  // Notice Publisher state with Language Tabs
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [editingNoticeId, setEditingNoticeId] = useState(null);
  const [noticeLangTab, setNoticeLangTab] = useState('en'); // 'en' | 'mr' | 'hi'
  const [noticeForm, setNoticeForm] = useState({
    title_en: '',
    title_mr: '',
    title_hi: '',
    content_en: '',
    content_mr: '',
    content_hi: '',
    category: 'general',
    section_id: 'all',
    is_important: false,
    attachmentFile: null,
    attachmentUrl: ''
  });

  // Marks / Progress Report Entry Modal state
  const [marksModalOpen, setMarksModalOpen] = useState(false);
  const [selectedStudentForMarks, setSelectedStudentForMarks] = useState(null);
  const [marksForm, setMarksForm] = useState({ subject_id: 'sub-p-math', subject_name: 'Mathematics', marks_obtained: 85, max_marks: 100, remarks: 'Good' });
  const [progressReportForm, setProgressReportForm] = useState({
    reading_grade: 'A',
    writing_grade: 'A',
    numeracy_grade: 'B+',
    art_grade: 'A+',
    sports_grade: 'A',
    discipline_grade: 'A',
    overall_grade: 'Excellent',
    teacher_remarks: 'Creative and active learner.'
  });

  const currentSection = activeTab !== 'overview' ? getSectionById(activeTab) : null;

  useEffect(() => {
    fetchDashboardData();
  }, [activeTab]);

  useRealtimeNotices(() => {
    axios.get(`/api/admin/notices`)
      .then(res => {
        if (res.data.success) setNoticesList(res.data.data);
      })
      .catch(() => {});
  });

  const fetchDashboardData = () => {
    setLoading(true);
    const secQuery = activeTab === 'overview' ? 'all' : activeTab;

    Promise.all([
      axios.get(`/api/admin/dashboard/stats?section_id=${secQuery}`),
      axios.get(`/api/admin/students?section_id=${secQuery}`),
      axios.get(`/api/admin/teachers?section_id=${secQuery}`),
      axios.get(`/api/admin/admissions?section_id=${secQuery}`),
      axios.get(`/api/admin/notices`)
    ]).then(([statsRes, studentsRes, teachersRes, admRes, noticesRes]) => {
      if (statsRes.data.success) setStats(statsRes.data.stats);
      if (studentsRes.data.success) setStudents(studentsRes.data.data);
      if (teachersRes.data.success) setTeachers(teachersRes.data.data);
      if (admRes.data.success) setAdmissions(admRes.data.data);
      if (noticesRes.data.success) setNoticesList(noticesRes.data.data);
    }).catch(err => console.error(err))
      .finally(() => setLoading(false));
  };

  // -------------------------------------------------------------
  // STUDENT MANAGEMENT HANDLERS
  // -------------------------------------------------------------
  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    const defaultSec = activeTab !== 'overview' ? activeTab : 'primary';
    const secObj = getSectionById(defaultSec);
    setStudentForm({
      first_name: '',
      last_name: '',
      gr_number: '',
      roll_number: '1',
      section_id: defaultSec,
      class_number: secObj ? secObj.classes[0].toString() : '1',
      division_name: 'A',
      stream: 'none',
      gender: 'Male',
      dob: '2015-01-01',
      father_name: '',
      mother_name: '',
      phone: '',
      address: '',
      photoFile: null,
      photoPreview: ''
    });
    setStudentModalOpen(true);
  };

  const handleOpenEditStudent = (std) => {
    setEditingStudent(std);
    setStudentForm({
      first_name: std.first_name || '',
      last_name: std.last_name || '',
      gr_number: std.gr_number || '',
      roll_number: std.roll_number?.toString() || '1',
      section_id: std.section_id || 'primary',
      class_number: std.class_number?.toString() || '1',
      division_name: std.division_name || 'A',
      stream: std.stream || 'none',
      gender: std.gender || 'Male',
      dob: std.dob || '2015-01-01',
      father_name: std.father_name || '',
      mother_name: std.mother_name || '',
      phone: std.phone || '',
      address: std.address || '',
      photoFile: null,
      photoPreview: std.photo || ''
    });
    setStudentModalOpen(true);
  };

  const handleStudentSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('first_name', studentForm.first_name);
    formData.append('last_name', studentForm.last_name);
    formData.append('gr_number', studentForm.gr_number);
    formData.append('roll_number', studentForm.roll_number);
    formData.append('section_id', studentForm.section_id);
    formData.append('class_number', studentForm.class_number);
    formData.append('division_name', studentForm.division_name);
    formData.append('stream', studentForm.stream);
    formData.append('gender', studentForm.gender);
    formData.append('dob', studentForm.dob);
    formData.append('father_name', studentForm.father_name);
    formData.append('mother_name', studentForm.mother_name);
    formData.append('phone', studentForm.phone);
    formData.append('address', studentForm.address);

    if (studentForm.photoFile) {
      formData.append('photo', studentForm.photoFile);
    } else if (studentForm.photoPreview) {
      formData.append('photo', studentForm.photoPreview);
    }

    const request = editingStudent
      ? axios.put(`/api/admin/students/${editingStudent.id}`, formData)
      : axios.post('/api/admin/students', formData);

    request.then(res => {
      if (res.data.success) {
        setStudentModalOpen(false);
        fetchDashboardData();
        showFirebaseSync(res.data.message || (editingStudent ? 'Student details updated (Synced to Firebase Cloud)' : 'Student registered successfully (Synced to Firebase Cloud)'));
      }
    }).catch(err => {
      alert(err.response?.data?.message || 'Failed to save student record');
    });
  };

  const handleDeleteStudent = (id) => {
    if (window.confirm('Are you sure you want to delete this student record? This cannot be undone.')) {
      axios.delete(`/api/admin/students/${id}`).then(res => {
        if (res.data.success) { fetchDashboardData(); showFirebaseSync('Student record deleted (Synced to Firebase Cloud)'); }
      }).catch(err => alert(err.response?.data?.message || 'Failed to delete student'));
    }
  };

  // -------------------------------------------------------------
  // TEACHER MANAGEMENT HANDLERS
  // -------------------------------------------------------------
  const handleOpenAddTeacher = () => {
    setEditingTeacher(null);
    const defaultSec = activeTab !== 'overview' ? activeTab : 'primary';
    const secObj = getSectionById(defaultSec);
    const randomEmp = 'EMP-' + Math.floor(100 + Math.random() * 900);
    setTeacherForm({
      full_name: '',
      employee_id: randomEmp,
      email: '',
      username: '',
      password: '',
      section_id: defaultSec,
      assigned_class: secObj ? secObj.classes[0].toString() : '1',
      designation: 'Assistant Teacher',
      qualification: 'B.Ed.',
      education: 'B.Ed.',
      experience: '2 Years Experience',
      phone: '',
      department: 'General',
      photoFile: null,
      photoPreview: ''
    });
    setTeacherModalOpen(true);
  };

  const handleOpenEditTeacher = (tch) => {
    setEditingTeacher(tch);
    setTeacherForm({
      full_name: tch.full_name || '',
      employee_id: tch.employee_id || '',
      email: tch.email || '',
      username: '',
      password: '',
      section_id: tch.section_id || 'primary',
      assigned_class: tch.assigned_class?.toString() || '1',
      designation: tch.designation || 'Teacher',
      qualification: tch.qualification || tch.education || 'B.Ed.',
      education: tch.education || tch.qualification || 'B.Ed.',
      experience: tch.experience || '',
      phone: tch.phone || '',
      department: tch.department || 'General',
      photoFile: null,
      photoPreview: tch.photo || ''
    });
    setTeacherModalOpen(true);
  };

  const handleTeacherSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('full_name', teacherForm.full_name);
    formData.append('employee_id', teacherForm.employee_id);
    formData.append('email', teacherForm.email);
    formData.append('username', teacherForm.username);
    formData.append('password', teacherForm.password);
    formData.append('section_id', teacherForm.section_id);
    formData.append('assigned_class', teacherForm.assigned_class);
    formData.append('designation', teacherForm.designation);
    formData.append('qualification', teacherForm.education || teacherForm.qualification);
    formData.append('education', teacherForm.education || teacherForm.qualification);
    formData.append('experience', teacherForm.experience);
    formData.append('phone', teacherForm.phone);
    formData.append('department', teacherForm.department);

    if (teacherForm.photoFile) {
      formData.append('photo', teacherForm.photoFile);
    } else if (teacherForm.photoPreview) {
      formData.append('photo', teacherForm.photoPreview);
    }

    const request = editingTeacher
      ? axios.put(`/api/admin/teachers/${editingTeacher.id}`, formData)
      : axios.post('/api/admin/teachers', formData);

    request.then(res => {
      if (res.data.success) {
        setTeacherModalOpen(false);
        fetchDashboardData();
        showFirebaseSync(res.data.message || (editingTeacher ? 'Teacher profile updated successfully (Synced to Firebase Cloud)' : 'Teacher registered successfully (Synced to Firebase Cloud)'));
      }
    }).catch(err => {
      alert(err.response?.data?.message || 'Failed to save teacher');
    });
  };

  const handleDeleteTeacher = (id) => {
    if (window.confirm('Are you sure you want to delete this teacher? Their login account and assignments will also be deleted.')) {
      axios.delete(`/api/admin/teachers/${id}`).then(res => {
        if (res.data.success) { fetchDashboardData(); showFirebaseSync('Teacher and associated login deleted (Synced to Firebase Cloud)'); }
      }).catch(err => showError(err.response?.data?.message || 'Failed to delete teacher'));
    }
  };

  // -------------------------------------------------------------
  // ADMISSION & NOTICE HANDLERS
  // -------------------------------------------------------------
  const handleAdmissionStatus = (id, newStatus) => {
    axios.put(`/api/admin/admissions/${id}/status`, { status: newStatus })
      .then(res => {
        if (res.data.success) { fetchDashboardData(); showFirebaseSync(`Admission status updated to '${newStatus}' (Synced to Firebase Cloud)`); }
      });
  };

  const handleNoticeSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('title_en', noticeForm.title_en);
    formData.append('title_mr', noticeForm.title_mr);
    formData.append('title_hi', noticeForm.title_hi);
    formData.append('content_en', noticeForm.content_en);
    formData.append('content_mr', noticeForm.content_mr);
    formData.append('content_hi', noticeForm.content_hi);
    formData.append('title', noticeForm.title_en || noticeForm.title_mr || noticeForm.title_hi);
    formData.append('content', noticeForm.content_en || noticeForm.content_mr || noticeForm.content_hi);
    formData.append('category', noticeForm.category);
    formData.append('section_id', noticeForm.section_id || (activeTab === 'overview' ? 'all' : activeTab));
    formData.append('is_important', noticeForm.is_important ? 'true' : 'false');
    if (noticeForm.attachmentFile) {
      formData.append('attachment', noticeForm.attachmentFile);
    }

    const req = editingNoticeId
      ? axios.put(`/api/admin/notices/${editingNoticeId}`, formData)
      : axios.post('/api/admin/notices', formData);

    req.then(res => {
      if (res.data.success) {
        setNoticeModalOpen(false);
        setEditingNoticeId(null);
        setNoticeForm({
          title_en: '',
          title_mr: '',
          title_hi: '',
          content_en: '',
          content_mr: '',
          content_hi: '',
          category: 'general',
          section_id: 'all',
          is_important: false,
          attachmentFile: null,
          attachmentUrl: ''
        });
        fetchDashboardData();
        showFirebaseSync(editingNoticeId ? 'Notice updated successfully (Synced to Firebase Cloud)' : 'Notice published successfully (Synced to Firebase Cloud)');
      }
    }).catch(err => showError(err.response?.data?.message || 'Failed to save notice'));
  };

  const handleEditNotice = (notice) => {
    setEditingNoticeId(notice.id);
    setNoticeForm({
      title_en: notice.title_en || notice.title || '',
      title_mr: notice.title_mr || '',
      title_hi: notice.title_hi || '',
      content_en: notice.content_en || notice.content || '',
      content_mr: notice.content_mr || '',
      content_hi: notice.content_hi || '',
      category: notice.category || 'general',
      section_id: notice.section_id || 'all',
      is_important: notice.is_important === 1,
      attachmentFile: null,
      attachmentUrl: notice.attachment_url || ''
    });
    setNoticeLangTab('en');
    setNoticeModalOpen(true);
  };

  const handleDeleteNotice = (id) => {
    if (window.confirm(i18n.language === 'mr' ? 'तुम्हाला ही सूचना हटवायची आहे का?' : i18n.language === 'hi' ? 'क्या आप इस सूचना को हटाना चाहते हैं?' : 'Are you sure you want to delete this notice?')) {
      axios.delete(`/api/admin/notices/${id}`).then(res => {
        if (res.data.success) { fetchDashboardData(); showFirebaseSync('Notice deleted (Synced to Firebase Cloud)'); }
      });
    }
  };

  const handleSaveMarks = (e) => {
    e.preventDefault();
    if (currentSection?.assessmentType === 'grade-based') {
      axios.post('/api/academics/progress-reports', {
        student_id: selectedStudentForMarks.id,
        ...progressReportForm
      }).then(res => {
        if (res.data.success) { setMarksModalOpen(false); showFirebaseSync('Academic report card saved (Synced to Firebase Cloud)'); }
      });
    } else {
      axios.post('/api/academics/marks', {
        student_id: selectedStudentForMarks.id,
        ...marksForm
      }).then(res => {
        if (res.data.success) { setMarksModalOpen(false); showFirebaseSync('Academic marks saved (Synced to Firebase Cloud)'); }
      });
    }
  };

  const COLORS = ['#10B981', '#2563EB', '#F59E0B', '#EF4444'];

  const studentColumns = [
    {
      header: 'Photo',
      render: (r) => (
        <img
          src={r.photo || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=200'}
          alt={r.first_name}
          className="w-9 h-9 rounded-full object-cover border border-amber-400 shrink-0"
        />
      )
    },
    { header: t('dashboard.grNo'), accessor: 'gr_number', render: (r) => <span className="font-mono font-bold">{r.gr_number}</span> },
    { header: t('dashboard.rollNo'), accessor: 'roll_number' },
    { header: t('dashboard.studentName'), render: (r) => <span className="font-semibold text-slate-900 dark:text-white">{r.first_name} {r.last_name}</span> },
    { header: t('dashboard.classDivision'), render: (r) => `Class ${r.class_number} (${r.division_name})` },
    { header: t('dashboard.gender'), accessor: 'gender' },
    { header: t('dashboard.parentContact'), accessor: 'phone' },
    {
      header: t('dashboard.actions'),
      render: (r) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setSelectedStudentForMarks(r);
              setMarksModalOpen(true);
            }}
            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg transition"
            title="Enter Marks / Report"
          >
            {currentSection?.assessmentType === 'grade-based' ? 'Report' : 'Marks'}
          </button>
          <button
            onClick={() => handleOpenEditStudent(r)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
            title="Edit Student"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDeleteStudent(r.id)}
            className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
            title="Delete Student"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  const teacherColumns = [
    {
      header: 'Photo',
      render: (r) => (
        <img
          src={r.photo || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200'}
          alt={r.full_name}
          className="w-10 h-10 rounded-full object-cover border-2 border-amber-400 shrink-0"
        />
      )
    },
    { header: 'Emp ID', accessor: 'employee_id', render: (r) => <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{r.employee_id}</span> },
    {
      header: 'Faculty Name',
      render: (r) => (
        <div>
          <div className="font-bold text-slate-900 dark:text-white">{r.full_name}</div>
          <div className="text-[11px] text-slate-500">{r.email}</div>
        </div>
      )
    },
    { header: 'Section', render: (r) => <span className="capitalize font-semibold text-amber-600 dark:text-amber-400">{r.section_id || 'All'}</span> },
    { header: 'Designation', accessor: 'designation' },
    {
      header: 'Education & Exp',
      render: (r) => (
        <div className="text-xs">
          <div className="font-semibold text-slate-800 dark:text-slate-200">{r.education || r.qualification || 'B.Ed.'}</div>
          {r.experience && <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">⭐ {r.experience}</div>}
        </div>
      )
    },
    { header: 'Phone', accessor: 'phone' },
    {
      header: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleOpenEditTeacher(r)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 rounded-lg transition"
            title="Edit Teacher"
          >
            <Edit className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDeleteTeacher(r.id)}
            className="p-1.5 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg transition"
            title="Delete Teacher"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )
    }
  ];

  if (loading && !stats) {
    return <DashboardLoadingSkeleton />;
  }

  return (
    <div className="space-y-8 pb-16">
      
      {/* Top Header & Fast Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900 dark:text-white">{t('dashboard.managementTitle')}</h2>
          <p className="text-xs text-slate-500">{t('dashboard.publishNoticeDesc')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleOpenAddTeacher}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow transition"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('dashboard.addTeacher', 'Add Teacher Manually')}</span>
          </button>
          <button
            onClick={handleOpenAddStudent}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t('dashboard.addStudent', 'Add Student Manually')}</span>
          </button>
          <button
            onClick={() => {
              setEditingNoticeId(null);
              setNoticeForm({
                title_en: '',
                title_mr: '',
                title_hi: '',
                content_en: '',
                content_mr: '',
                content_hi: '',
                category: 'general',
                section_id: activeTab === 'overview' ? 'all' : activeTab,
                is_important: false,
                attachmentFile: null,
                attachmentUrl: ''
              });
              setNoticeLangTab('en');
              setNoticeModalOpen(true);
            }}
            className="px-4 py-2 bg-slate-900 text-amber-400 hover:bg-slate-800 font-bold rounded-xl text-xs flex items-center gap-2 shadow transition"
          >
            <Bell className="w-4 h-4" />
            <span>{t('dashboard.publishNotice')}</span>
          </button>
        </div>
      </div>

      {/* Top-Level Section Switcher Tabs */}
      <SectionTabs
        activeSection={activeTab}
        onSelectSection={setActiveTab}
        showOverview={isSuperAdmin}
      />

      {/* Dynamic Theme Banner */}
      {currentSection && (
        <div className="p-4 rounded-2xl flex items-center justify-between text-xs font-semibold" style={{ backgroundColor: currentSection.themeBg, color: currentSection.themeColor }}>
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4" />
            <span>{t('dashboard.activeContext')}: <strong>{getSectionName(currentSection, i18n.language)}</strong> ({currentSection.assessmentType})</span>
          </div>
          <span>{t('sections.sectionHead')}: {currentSection.sectionHead}</span>
        </div>
      )}

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title={t('dashboard.totalStudents')} value={stats?.totalStudents || 0} icon={Users} color="blue" subtitle={t('dashboard.studentRecords')} />
        <StatCard title={t('dashboard.manageFaculty')} value={stats?.totalTeachers || 0} icon={GraduationCap} color="emerald" subtitle={t('dashboard.manageFacultyDesc')} />
        <StatCard title={t('dashboard.pendingAdmissions')} value={stats?.pendingAdmissions || 0} icon={FileText} color="amber" subtitle={t('dashboard.newAdmissionDesc')} />
        <StatCard title={t('dashboard.tabNotices')} value={stats?.totalNotices || 0} icon={Bell} color="rose" subtitle={t('dashboard.manageNotices')} />
      </div>

      {/* Navigation View Sub-Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-slate-200 dark:border-slate-800 pb-3">
        <button
          onClick={() => setSubTab('overview')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'overview'
              ? 'bg-slate-900 text-amber-400 shadow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>Overview & Charts</span>
        </button>

        <button
          onClick={() => setSubTab('students')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'students'
              ? 'bg-slate-900 text-amber-400 shadow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Students ({students.length})</span>
        </button>

        <button
          onClick={() => setSubTab('teachers')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'teachers'
              ? 'bg-slate-900 text-amber-400 shadow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <GraduationCap className="w-3.5 h-3.5" />
          <span>Teachers & Faculty ({teachers.length})</span>
        </button>

        <button
          onClick={() => setSubTab('admissions')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'admissions'
              ? 'bg-slate-900 text-amber-400 shadow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Admissions ({admissions.length})</span>
        </button>

        <button
          onClick={() => setSubTab('notices')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
            subTab === 'notices'
              ? 'bg-slate-900 text-amber-400 shadow'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Notices ({noticesList.length})</span>
        </button>
      </div>

      {/* SUBTAB 1: Overview & Charts */}
      {subTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">{t('dashboard.classWiseDistribution')}</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats?.classStrength || []}>
                  <XAxis dataKey="class_number" tickFormatter={(v) => `Class ${v}`} />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="count" fill={currentSection?.themeColor || '#2563EB'} radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">{t('dashboard.gender')}</h3>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={stats?.genderRatio || []} dataKey="count" nameKey="gender" cx="50%" cy="50%" outerRadius={80} label>
                    {(stats?.genderRatio || []).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: Student Records Management */}
      {(subTab === 'students' || subTab === 'overview') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-500" />
              <span>{t('dashboard.assignedClassStudents')}</span>
            </h3>
            <button
              onClick={handleOpenAddStudent}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow transition"
            >
              <Plus className="w-4 h-4" />
              <span>{t('dashboard.addStudent', 'Add Student Manually')}</span>
            </button>
          </div>
          <DataTable
            columns={studentColumns}
            data={students}
            searchPlaceholder={t('common.search')}
          />
        </div>
      )}

      {/* SUBTAB 3: Teacher & Faculty Management */}
      {(subTab === 'teachers' || subTab === 'overview') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <GraduationCap className="w-5 h-5 text-emerald-500" />
              <span>{t('dashboard.teachersRoster', 'Faculty & Staff Members')}</span>
            </h3>
            <button
              onClick={handleOpenAddTeacher}
              className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 shadow transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('dashboard.addTeacher', 'Add Teacher Manually')}</span>
            </button>
          </div>
          <DataTable
            columns={teacherColumns}
            data={teachers}
            searchPlaceholder="Search faculty by name, employee ID, qualification..."
          />
        </div>
      )}

      {/* SUBTAB 4: Pending Admissions */}
      {(subTab === 'admissions' || subTab === 'overview') && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FileText className="w-5 h-5 text-amber-500" />
            <span>{t('dashboard.onlineAdmissionsManagement')}</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold uppercase">
                <tr>
                  <th className="p-3">{t('dashboard.appNo')}</th>
                  <th className="p-3">{t('dashboard.applicant')}</th>
                  <th className="p-3">{t('dashboard.appliedFor')}</th>
                  <th className="p-3">{t('dashboard.parentName')} & {t('dashboard.phone')}</th>
                  <th className="p-3">{t('common.status')}</th>
                  <th className="p-3">{t('dashboard.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {admissions.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="p-6 text-center text-slate-400">No admission applications pending.</td>
                  </tr>
                ) : (
                  admissions.map(adm => (
                    <tr key={adm.id}>
                      <td className="p-3 font-mono font-bold">{adm.application_no}</td>
                      <td className="p-3 font-semibold">{adm.applicant_name}</td>
                      <td className="p-3">Class {adm.class_number}</td>
                      <td className="p-3">{adm.parent_name} ({adm.phone})</td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          adm.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : adm.status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {adm.status === 'approved' ? t('common.approved') : adm.status === 'rejected' ? t('common.rejected') : t('common.pending')}
                        </span>
                      </td>
                      <td className="p-3 flex items-center gap-2">
                        <button
                          onClick={() => handleAdmissionStatus(adm.id, 'approved')}
                          className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                          title={t('common.approved')}
                        >
                          <CheckCircle className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleAdmissionStatus(adm.id, 'rejected')}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          title={t('common.rejected')}
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SUBTAB 5: Notices Management */}
      {(subTab === 'notices' || subTab === 'overview') && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Bell className="w-5 h-5 text-rose-500" />
              <span>{t('dashboard.manageNotices')}</span>
            </h3>
            <button
              onClick={() => {
                setEditingNoticeId(null);
                setNoticeForm({
                  title_en: '',
                  title_mr: '',
                  title_hi: '',
                  content_en: '',
                  content_mr: '',
                  content_hi: '',
                  category: 'general',
                  section_id: activeTab === 'overview' ? 'all' : activeTab,
                  is_important: false,
                  attachmentFile: null,
                  attachmentUrl: ''
                });
                setNoticeLangTab('en');
                setNoticeModalOpen(true);
              }}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1 shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('dashboard.publishNotice')}</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800 text-slate-500 font-bold uppercase">
                <tr>
                  <th className="p-3">{t('dashboard.noticeTitle')}</th>
                  <th className="p-3">{t('dashboard.category')}</th>
                  <th className="p-3">{t('dashboard.targetSection')}</th>
                  <th className="p-3">{t('dashboard.date')}</th>
                  <th className="p-3">{t('dashboard.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-800 dark:text-slate-200">
                {noticesList.map(n => {
                  const catMeta = getNoticeCategoryMeta(n.category, i18n.language);
                  const secObj = n.section_id ? getSectionById(n.section_id) : null;
                  return (
                    <tr key={n.id}>
                      <td className="p-3 font-semibold">
                        <div>{getLocalizedText(n, 'title', i18n.language)}</div>
                        {n.attachment_url && (
                          <a
                            href={n.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[10px] text-amber-600 dark:text-amber-400 hover:underline mt-0.5"
                          >
                            <FileText className="w-3 h-3" />
                            <span>{t('common.downloadPdf')}</span>
                          </a>
                        )}
                      </td>
                      <td className="p-3">
                        <span className={`px-2 py-0.5 font-bold rounded text-[10px] ${catMeta.badgeClass}`}>
                          {catMeta.label}
                        </span>
                      </td>
                      <td className="p-3">{secObj ? getSectionName(secObj, i18n.language) : t('common.allSections')}</td>
                      <td className="p-3 text-slate-500">{formatLocalizedDate(n.created_at, i18n.language)}</td>
                      <td className="p-3 flex items-center gap-2">
                        <button
                          onClick={() => handleEditNotice(n)}
                          className="p-1 text-blue-600 hover:bg-blue-50 rounded"
                          title={t('common.edit')}
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteNotice(n.id)}
                          className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                          title={t('common.delete')}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: ADD / EDIT STUDENT MANUALLY                          */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? t('dashboard.editStudent', 'Edit Student Record') : t('dashboard.addStudent', 'Add Student Manually')}
      >
        <form onSubmit={handleStudentSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">First Name *</label>
              <input
                type="text"
                required
                value={studentForm.first_name}
                onChange={e => setStudentForm({ ...studentForm, first_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Aarav"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Last Name *</label>
              <input
                type="text"
                required
                value={studentForm.last_name}
                onChange={e => setStudentForm({ ...studentForm, last_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Sharma"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Section *</label>
              <select
                value={studentForm.section_id}
                onChange={e => {
                  const newSec = e.target.value;
                  const secObj = getSectionById(newSec);
                  setStudentForm({
                    ...studentForm,
                    section_id: newSec,
                    class_number: secObj ? secObj.classes[0].toString() : '1'
                  });
                }}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                {SECTIONS_CONFIG.map(s => (
                  <option key={s.id} value={s.id}>{getSectionName(s, i18n.language)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Class *</label>
              <select
                value={studentForm.class_number}
                onChange={e => setStudentForm({ ...studentForm, class_number: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                {getSectionById(studentForm.section_id)?.classes?.map(c => (
                  <option key={c} value={c}>Class {c}</option>
                )) || <option value="1">Class 1</option>}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Division</label>
              <input
                type="text"
                value={studentForm.division_name}
                onChange={e => setStudentForm({ ...studentForm, division_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="A / B"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Roll Number *</label>
              <input
                type="number"
                required
                value={studentForm.roll_number}
                onChange={e => setStudentForm({ ...studentForm, roll_number: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">G.R. Number</label>
              <input
                type="text"
                value={studentForm.gr_number}
                onChange={e => setStudentForm({ ...studentForm, gr_number: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono"
                placeholder="Leave blank to auto-generate"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Gender</label>
              <select
                value={studentForm.gender}
                onChange={e => setStudentForm({ ...studentForm, gender: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Date of Birth</label>
              <input
                type="date"
                value={studentForm.dob}
                onChange={e => setStudentForm({ ...studentForm, dob: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Parent Phone</label>
              <input
                type="tel"
                value={studentForm.phone}
                onChange={e => setStudentForm({ ...studentForm, phone: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="+91 98901 23456"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Father's Name</label>
              <input
                type="text"
                value={studentForm.father_name}
                onChange={e => setStudentForm({ ...studentForm, father_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Mother's Name</label>
              <input
                type="text"
                value={studentForm.mother_name}
                onChange={e => setStudentForm({ ...studentForm, mother_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Residential Address</label>
            <input
              type="text"
              value={studentForm.address}
              onChange={e => setStudentForm({ ...studentForm, address: e.target.value })}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              placeholder="Village, Taluka, District"
            />
          </div>

          {/* Student Photo */}
          <div>
            <label className="block font-semibold mb-1">Student Photo</label>
            <div className="flex items-center gap-3">
              {studentForm.photoPreview && (
                <img src={studentForm.photoPreview} alt="Preview" className="w-12 h-12 rounded-full object-cover border" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={e => {
                  if (e.target.files?.[0]) {
                    const file = e.target.files[0];
                    setStudentForm({
                      ...studentForm,
                      photoFile: file,
                      photoPreview: URL.createObjectURL(file)
                    });
                  }
                }}
                className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl text-xs shadow transition mt-2"
          >
            {editingStudent ? 'Update Student Details' : 'Register Student Record'}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: ADD / EDIT TEACHER MANUALLY                          */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={teacherModalOpen}
        onClose={() => setTeacherModalOpen(false)}
        title={editingTeacher ? t('dashboard.editTeacher', 'Edit Teacher Profile') : t('dashboard.addTeacher', 'Add Teacher Manually')}
      >
        <form onSubmit={handleTeacherSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={teacherForm.full_name}
                onChange={e => setTeacherForm({ ...teacherForm, full_name: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Smt. Sunita R. Patil"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Employee ID *</label>
              <input
                type="text"
                required
                disabled={!!editingTeacher}
                value={teacherForm.employee_id}
                onChange={e => setTeacherForm({ ...teacherForm, employee_id: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono"
                placeholder="e.g. EMP-101"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Email Address *</label>
              <input
                type="email"
                required
                value={teacherForm.email}
                onChange={e => setTeacherForm({ ...teacherForm, email: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="teacher@school.gov.in"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Contact Phone</label>
              <input
                type="tel"
                value={teacherForm.phone}
                onChange={e => setTeacherForm({ ...teacherForm, phone: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="+91 94228 12345"
              />
            </div>
          </div>

          {!editingTeacher && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
              <div>
                <label className="block font-semibold mb-1">Login Username</label>
                <input
                  type="text"
                  value={teacherForm.username}
                  onChange={e => setTeacherForm({ ...teacherForm, username: e.target.value })}
                  className="w-full p-2 bg-white dark:bg-slate-900 border rounded-xl"
                  placeholder="Defaults to employee ID"
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">Login Password</label>
                <input
                  type="password"
                  value={teacherForm.password}
                  onChange={e => setTeacherForm({ ...teacherForm, password: e.target.value })}
                  className="w-full p-2 bg-white dark:bg-slate-900 border rounded-xl"
                  placeholder="Defaults to teacher123"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">School Section *</label>
              <select
                value={teacherForm.section_id}
                onChange={e => {
                  const newSec = e.target.value;
                  const secObj = getSectionById(newSec);
                  setTeacherForm({
                    ...teacherForm,
                    section_id: newSec,
                    assigned_class: secObj ? secObj.classes[0].toString() : '1'
                  });
                }}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                {SECTIONS_CONFIG.map(s => (
                  <option key={s.id} value={s.id}>{getSectionName(s, i18n.language)}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned Class</label>
              <select
                value={teacherForm.assigned_class}
                onChange={e => setTeacherForm({ ...teacherForm, assigned_class: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                {getSectionById(teacherForm.section_id)?.classes?.map(c => (
                  <option key={c} value={c}>Class {c}</option>
                )) || <option value="1">Class 1</option>}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Designation</label>
              <input
                type="text"
                value={teacherForm.designation}
                onChange={e => setTeacherForm({ ...teacherForm, designation: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Assistant Teacher"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t('dashboard.education', 'Education / Qualification')} *</label>
              <input
                type="text"
                required
                value={teacherForm.education}
                onChange={e => setTeacherForm({ ...teacherForm, education: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. M.Sc. (Maths), B.Ed."
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t('dashboard.experience', 'Teaching Experience')} *</label>
              <input
                type="text"
                required
                value={teacherForm.experience}
                onChange={e => setTeacherForm({ ...teacherForm, experience: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. 5+ Years Teaching Experience"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Department</label>
            <input
              type="text"
              value={teacherForm.department}
              onChange={e => setTeacherForm({ ...teacherForm, department: e.target.value })}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              placeholder="e.g. Mathematics & Science"
            />
          </div>

          {/* Profile Picture */}
          <div>
            <label className="block font-semibold mb-1">{t('dashboard.profilePicture', 'Profile Picture')}</label>
            <div className="flex items-center gap-3">
              {teacherForm.photoPreview && (
                <img src={teacherForm.photoPreview} alt="Preview" className="w-12 h-12 rounded-full object-cover border" />
              )}
              <input
                type="file"
                accept="image/*"
                onChange={e => {
                  if (e.target.files?.[0]) {
                    const file = e.target.files[0];
                    setTeacherForm({
                      ...teacherForm,
                      photoFile: file,
                      photoPreview: URL.createObjectURL(file)
                    });
                  }
                }}
                className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow transition mt-2"
          >
            {editingTeacher ? 'Update Teacher Record' : 'Register Faculty Member'}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: NOTICE PUBLISHER                                     */}
      {/* ------------------------------------------------------------- */}
      <Modal isOpen={noticeModalOpen} onClose={() => setNoticeModalOpen(false)} title={editingNoticeId ? t('common.edit') : t('dashboard.publishNotice')}>
        <form onSubmit={handleNoticeSubmit} className="space-y-4">
          <div className="flex border-b border-slate-200 dark:border-slate-700 gap-2 pb-2">
            <button
              type="button"
              onClick={() => setNoticeLangTab('en')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                noticeLangTab === 'en'
                  ? 'bg-slate-900 text-amber-400 shadow'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{t('dashboard.tabEnglish')}</span>
            </button>
            <button
              type="button"
              onClick={() => setNoticeLangTab('mr')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                noticeLangTab === 'mr'
                  ? 'bg-slate-900 text-amber-400 shadow'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{t('dashboard.tabMarathi')}</span>
            </button>
            <button
              type="button"
              onClick={() => setNoticeLangTab('hi')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                noticeLangTab === 'hi'
                  ? 'bg-slate-900 text-amber-400 shadow'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <span>{t('dashboard.tabHindi')}</span>
            </button>
          </div>

          {noticeLangTab === 'en' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldTitleEn')}</label>
                <input
                  type="text"
                  required
                  value={noticeForm.title_en}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title_en: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldDescEn')}</label>
                <textarea
                  rows="3"
                  required
                  value={noticeForm.content_en}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content_en: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                ></textarea>
              </div>
            </div>
          )}

          {noticeLangTab === 'mr' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldTitleMr')}</label>
                <input
                  type="text"
                  value={noticeForm.title_mr}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title_mr: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldDescMr')}</label>
                <textarea
                  rows="3"
                  value={noticeForm.content_mr}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content_mr: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                ></textarea>
              </div>
            </div>
          )}

          {noticeLangTab === 'hi' && (
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldTitleHi')}</label>
                <input
                  type="text"
                  value={noticeForm.title_hi}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title_hi: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">{t('dashboard.fieldDescHi')}</label>
                <textarea
                  rows="3"
                  value={noticeForm.content_hi}
                  onChange={(e) => setNoticeForm({ ...noticeForm, content_hi: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
                ></textarea>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">{t('dashboard.category')}</label>
              <select
                value={noticeForm.category}
                onChange={(e) => setNoticeForm({ ...noticeForm, category: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
              >
                <option value="scholarship">{t('dashboard.categoryScholarship', 'Scholarship & Financial Aid')}</option>
                <option value="meeting">{t('dashboard.categoryMeeting', 'Parent-Teacher Meeting')}</option>
                <option value="exam">{t('dashboard.categoryExam', 'Examination / Schedule')}</option>
                <option value="board_exam">{t('dashboard.categoryBoardExam', 'SSC / HSC Board Exam')}</option>
                <option value="scheme">{t('dashboard.categoryScheme', 'Government Welfare Scheme')}</option>
                <option value="event">{t('dashboard.categoryEvent', 'Sports & Cultural Event')}</option>
                <option value="holiday">{t('dashboard.categoryHoliday', 'Holiday Circular')}</option>
                <option value="general">{t('dashboard.categoryGeneral', 'General Announcement')}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">{t('dashboard.targetSection')}</label>
              <select
                value={noticeForm.section_id}
                onChange={(e) => setNoticeForm({ ...noticeForm, section_id: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl text-xs"
              >
                <option value="all">{t('common.allSections')}</option>
                {SECTIONS_CONFIG.map(s => (
                  <option key={s.id} value={s.id}>{getSectionName(s, i18n.language)}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">{t('dashboard.attachmentPdf', 'Information PDF Attachment (Optional)')}</label>
            {noticeForm.attachmentUrl && !noticeForm.attachmentFile && (
              <div className="mb-1.5 text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <a href={noticeForm.attachmentUrl} target="_blank" rel="noreferrer" className="underline">
                  {t('dashboard.currentAttachment', 'Current Attached PDF')}
                </a>
              </div>
            )}
            <input
              type="file"
              accept="application/pdf"
              onChange={(e) => setNoticeForm({ ...noticeForm, attachmentFile: e.target.files?.[0] || null })}
              className="w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-amber-100 file:text-amber-800 dark:file:bg-amber-950 dark:file:text-amber-300"
            />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="is_important"
              checked={noticeForm.is_important}
              onChange={(e) => setNoticeForm({ ...noticeForm, is_important: e.target.checked })}
              className="rounded text-amber-500 focus:ring-amber-400"
            />
            <label htmlFor="is_important" className="text-xs font-medium cursor-pointer">
              {t('common.badgeImportant')}
            </label>
          </div>

          <button type="submit" className="w-full py-3 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs shadow hover:bg-amber-400 transition">
            {editingNoticeId ? t('common.save') : t('dashboard.publishNotice')}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: MARKS / PROGRESS REPORT ENTRY                        */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={marksModalOpen}
        onClose={() => setMarksModalOpen(false)}
        title={currentSection?.assessmentType === 'grade-based' ? `${t('dashboard.primarySectionCount')} (${selectedStudentForMarks?.first_name})` : `${t('dashboard.marksEntryModalTitle')} (${selectedStudentForMarks?.first_name})`}
      >
        <form onSubmit={handleSaveMarks} className="space-y-4 text-xs">
          {currentSection?.assessmentType === 'grade-based' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('results.readingGrade', 'Reading Skill Grade')}</label>
                  <input type="text" value={progressReportForm.reading_grade} onChange={e => setProgressReportForm({...progressReportForm, reading_grade: e.target.value})} className="w-full p-2 border rounded-xl" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('results.writingGrade', 'Writing Skill Grade')}</label>
                  <input type="text" value={progressReportForm.writing_grade} onChange={e => setProgressReportForm({...progressReportForm, writing_grade: e.target.value})} className="w-full p-2 border rounded-xl" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('results.numeracyGrade', 'Numeracy Skill Grade')}</label>
                  <input type="text" value={progressReportForm.numeracy_grade} onChange={e => setProgressReportForm({...progressReportForm, numeracy_grade: e.target.value})} className="w-full p-2 border rounded-xl" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('results.artGrade', 'Art & Craft Grade')}</label>
                  <input type="text" value={progressReportForm.art_grade} onChange={e => setProgressReportForm({...progressReportForm, art_grade: e.target.value})} className="w-full p-2 border rounded-xl" />
                </div>
              </div>
              <div>
                <label className="block font-semibold mb-1">{t('results.teacherOverallRemarks', "Teacher's Overall Remarks")}</label>
                <textarea rows="3" value={progressReportForm.teacher_remarks} onChange={e => setProgressReportForm({...progressReportForm, teacher_remarks: e.target.value})} className="w-full p-2 border rounded-xl"></textarea>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div>
                <label className="block font-semibold mb-1">{t('dashboard.subject')}</label>
                <input type="text" value={marksForm.subject_name} onChange={e => setMarksForm({...marksForm, subject_name: e.target.value})} className="w-full p-2 border rounded-xl" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">{t('dashboard.marksObtained')}</label>
                  <input type="number" value={marksForm.marks_obtained} onChange={e => setMarksForm({...marksForm, marks_obtained: parseFloat(e.target.value)})} className="w-full p-2 border rounded-xl" />
                </div>
                <div>
                  <label className="block font-semibold mb-1">{t('dashboard.maxMarks')}</label>
                  <input type="number" value={marksForm.max_marks} onChange={e => setMarksForm({...marksForm, max_marks: parseFloat(e.target.value)})} className="w-full p-2 border rounded-xl" />
                </div>
              </div>
            </div>
          )}

          <button type="submit" className="w-full py-3 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs shadow hover:bg-amber-400 transition">
            {t('dashboard.saveMarks')}
          </button>
        </form>
      </Modal>

    </div>
  );
}
