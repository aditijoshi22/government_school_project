import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import StatCard from '../../components/ui/StatCard';
import DataTable from '../../components/ui/DataTable';
import Modal from '../../components/common/Modal';
import { getSectionById, getSectionName, getSectionShortName, SECTIONS_CONFIG } from '@shared/sections.config';
import {
  Users, GraduationCap, Bell, Plus, BookOpen, AlertCircle,
  Edit, Trash2, Camera, UserPlus, Phone, Award, Sparkles, Download
} from 'lucide-react';
import { formatLocalizedDate, getLocalizedText } from '../../utils/bilingual';
import DashboardLoadingSkeleton from '../../components/common/DashboardLoadingSkeleton';
import { useToast } from '../../context/ToastContext';
import { useRealtimeNotices } from '../../hooks/useRealtimeNotices';
import { getNoticeCategoryMeta } from '../../utils/noticeCategories';

export default function TeacherDashboard({ user }) {
  const { t, i18n } = useTranslation(['dashboard', 'common', 'results', 'auth']);
  const { showFirebaseSync, showError } = useToast();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Profile Edit Modal state
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    full_name: '',
    designation: '',
    education: '',
    experience: '',
    phone: '',
    department: '',
    bio: '',
    photoFile: null,
    photoPreview: ''
  });

  // Student Add / Edit Modal state
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);
  const [studentForm, setStudentForm] = useState({
    first_name: '',
    last_name: '',
    gr_number: '',
    roll_number: '1',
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

  // Notice Modal states
  const [noticeModalOpen, setNoticeModalOpen] = useState(false);
  const [noticeLangTab, setNoticeLangTab] = useState('en');
  const [noticeForm, setNoticeForm] = useState({
    title_en: '',
    title_mr: '',
    title_hi: '',
    content_en: '',
    content_mr: '',
    content_hi: '',
    category: 'general',
    is_important: false,
    attachmentFile: null
  });

  // Marks Modal states
  const [marksModalOpen, setMarksModalOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [marksForm, setMarksForm] = useState({ subject_id: '', subject_name: '', marks_obtained: 85, max_marks: 100, remarks: '' });
  const [progressReportForm, setProgressReportForm] = useState({
    reading_grade: 'A',
    writing_grade: 'A',
    numeracy_grade: 'B+',
    art_grade: 'A+',
    sports_grade: 'A',
    discipline_grade: 'A',
    overall_grade: 'Excellent',
    teacher_remarks: ''
  });

  const [activeTab, setActiveTab] = useState('students'); // 'students' | 'notices'

  useEffect(() => {
    fetchTeacherData();
  }, [i18n.language]);

  useRealtimeNotices(() => {
    fetchTeacherData();
  });

  const fetchTeacherData = () => {
    setLoading(true);
    axios.get(`/api/teacher/dashboard?lang=${i18n.language}`)
      .then(res => {
        if (res.data.success) {
          setData(res.data.data);
          setError(null);
        }
      })
      .catch(err => {
        console.error(err);
        setError(err.response?.data?.message || 'Failed to load teacher dashboard data.');
      })
      .finally(() => setLoading(false));
  };

  // -------------------------------------------------------------
  // PROFILE EDIT HANDLERS
  // -------------------------------------------------------------
  const handleOpenEditProfile = () => {
    const tch = data?.teacher;
    setProfileForm({
      full_name: tch?.full_name || user?.username || '',
      designation: tch?.designation || 'Teacher',
      education: tch?.education || tch?.qualification || '',
      experience: tch?.experience || '',
      phone: tch?.phone || '',
      department: tch?.department || '',
      bio: tch?.bio || '',
      photoFile: null,
      photoPreview: tch?.photo || ''
    });
    setProfileModalOpen(true);
  };

  const handleProfileSubmit = (e) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append('full_name', profileForm.full_name);
    formData.append('designation', profileForm.designation);
    formData.append('education', profileForm.education);
    formData.append('qualification', profileForm.education);
    formData.append('experience', profileForm.experience);
    formData.append('phone', profileForm.phone);
    formData.append('department', profileForm.department);
    formData.append('bio', profileForm.bio);

    if (profileForm.photoFile) {
      formData.append('photo', profileForm.photoFile);
    } else if (profileForm.photoPreview) {
      formData.append('photo', profileForm.photoPreview);
    }

    axios.put('/api/teacher/profile', formData)
      .then(res => {
        if (res.data.success) {
          setProfileModalOpen(false);
          fetchTeacherData();
          showFirebaseSync('Your teacher profile has been updated successfully! (Synced to Firebase Cloud)');
        }
      })
      .catch(err => alert(err.response?.data?.message || 'Failed to update profile'));
  };

  // -------------------------------------------------------------
  // STUDENT ADD / EDIT HANDLERS
  // -------------------------------------------------------------
  const handleOpenAddStudent = () => {
    setEditingStudent(null);
    const classes = data?.availableClasses || [1, 2, 3, 4];
    setStudentForm({
      first_name: '',
      last_name: '',
      gr_number: '',
      roll_number: ((data?.students?.length || 0) + 1).toString(),
      class_number: classes[0].toString(),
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
      ? axios.put(`/api/teacher/students/${editingStudent.id}`, formData)
      : axios.post('/api/teacher/students', formData);

    request.then(res => {
      if (res.data.success) {
        setStudentModalOpen(false);
        fetchTeacherData();
        showFirebaseSync(editingStudent ? 'Student details updated (Synced to Firebase Cloud)' : 'Student added to your class successfully! (Synced to Firebase Cloud)');
      }
    }).catch(err => alert(err.response?.data?.message || 'Failed to save student record'));
  };

  const handleDeleteStudent = (id) => {
    if (window.confirm('Are you sure you want to delete this student from your class?')) {
      axios.delete(`/api/teacher/students/${id}`).then(res => {
        if (res.data.success) { fetchTeacherData(); showFirebaseSync('Student record deleted (Synced to Firebase Cloud)'); }
      }).catch(err => showError(err.response?.data?.message || 'Failed to delete student'));
    }
  };

  // -------------------------------------------------------------
  // NOTICE & MARKS HANDLERS
  // -------------------------------------------------------------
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
    formData.append('is_important', noticeForm.is_important ? 'true' : 'false');
    const secId = data?.teacher?.section_id || user?.section_id || '';
    if (secId) formData.append('section_id', secId);
    if (noticeForm.attachmentFile) {
      formData.append('attachment', noticeForm.attachmentFile);
    }

    axios.post('/api/admin/notices', formData).then(res => {
      if (res.data.success) {
        setNoticeModalOpen(false);
        setNoticeForm({
          title_en: '',
          title_mr: '',
          title_hi: '',
          content_en: '',
          content_mr: '',
          content_hi: '',
          category: 'general',
          is_important: false,
          attachmentFile: null
        });
        fetchTeacherData();
        showFirebaseSync('Notice published successfully (Synced to Firebase Cloud)');
      }
    }).catch(err => showError(err.response?.data?.message || 'Failed to publish notice'));
  };

  const handleSaveMarks = (e) => {
    e.preventDefault();
    if (!selectedStudent) return;
    const currentSec = getSectionById(selectedStudent.section_id);

    if (currentSec?.assessmentType === 'grade-based') {
      axios.post('/api/academics/progress-reports', {
        student_id: selectedStudent.id,
        ...progressReportForm
      }).then(res => {
        if (res.data.success) {
          setMarksModalOpen(false);
          showFirebaseSync('Progress Report Card saved successfully! (Synced to Firebase Cloud)');
        }
      }).catch(err => alert(err.response?.data?.message || 'Failed to save progress report.'));
    } else {
      axios.post('/api/academics/marks', {
        student_id: selectedStudent.id,
        ...marksForm
      }).then(res => {
        if (res.data.success) {
          setMarksModalOpen(false);
          showFirebaseSync('Academic marks recorded successfully! (Synced to Firebase Cloud)');
        }
      }).catch(err => alert(err.response?.data?.message || 'Failed to save marks.'));
    }
  };

  if (loading) {
    return <DashboardLoadingSkeleton />;
  }

  if (error) {
    return (
      <div className="p-6 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-3xl text-rose-800 dark:text-rose-200 text-sm flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
        <button
          onClick={fetchTeacherData}
          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-xl text-xs font-bold transition"
        >
          {t('common.retry', 'Retry')}
        </button>
      </div>
    );
  }

  const teacher = data?.teacher;
  const section = getSectionById(teacher?.section_id);
  const students = data?.students || [];
  const assignments = data?.assignments || [];
  const notices = data?.notices || [];
  const availableClasses = data?.availableClasses || [1, 2, 3, 4];

  const studentColumns = [
    {
      header: 'Photo',
      render: (r) => (
        <img
          src={r.photo || 'https://images.unsplash.com/photo-1544717305-2782549b5136?auto=format&fit=crop&q=80&w=200'}
          alt={r.first_name}
          className="w-9 h-9 rounded-full object-cover border border-emerald-400 shrink-0"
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
              setSelectedStudent(r);
              if (assignments.length > 0) {
                setMarksForm(prev => ({
                  ...prev,
                  subject_id: assignments[0].subject_id || 'sub-1-math',
                  subject_name: assignments[0].subject_id === 'sub-p-math' ? 'Mathematics' : 'Subject Test'
                }));
              }
              setMarksModalOpen(true);
            }}
            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs rounded-xl shadow transition flex items-center gap-1"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{section?.assessmentType === 'grade-based' ? 'Report' : 'Marks'}</span>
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

  return (
    <div className="space-y-8 pb-16">
      
      {/* Teacher Profile & Greeting Header */}
      <div className="bg-gradient-to-r from-emerald-900 via-slate-900 to-slate-900 text-white p-6 md:p-8 rounded-3xl shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-6 border border-slate-800">
        <div className="flex items-center gap-5">
          <div className="relative group shrink-0">
            <img
              src={teacher?.photo || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200'}
              alt={teacher?.full_name || user?.username}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400 shadow-xl"
            />
            <button
              onClick={handleOpenEditProfile}
              className="absolute -bottom-1 -right-1 p-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-lg shadow-md transition"
              title="Change Profile Picture"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs bg-emerald-500/20 text-emerald-300 font-bold px-2.5 py-0.5 rounded-full border border-emerald-400/30">
                {t('dashboard.teacherDashboard')}
              </span>
              <span className="text-xs text-slate-400 font-mono">• ID: {teacher?.employee_id || 'N/A'}</span>
            </div>
            <h1 className="text-2xl font-extrabold text-white">{teacher?.full_name || user?.username || 'Teacher'}</h1>
            <p className="text-xs text-slate-300 font-medium">
              {getLocalizedText(teacher, 'designation', i18n.language) || teacher?.designation || 'Teacher'} • {teacher?.department || 'Faculty'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
              {(teacher?.education || teacher?.qualification) && (
                <span className="text-emerald-300 font-semibold flex items-center gap-1">
                  🎓 {teacher.education || teacher.qualification}
                </span>
              )}
              {teacher?.experience && (
                <span className="text-amber-300 font-medium flex items-center gap-1">
                  ⭐ {teacher.experience}
                </span>
              )}
              {teacher?.phone && (
                <span className="text-slate-400 flex items-center gap-1">
                  <Phone className="w-3 h-3 text-emerald-400" /> {teacher.phone}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleOpenEditProfile}
            className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white font-bold rounded-xl text-xs flex items-center gap-2 border border-white/20 shadow transition"
          >
            <Edit className="w-4 h-4 text-emerald-400" />
            <span>{t('dashboard.editProfile', 'Edit Profile')}</span>
          </button>
          <button
            onClick={() => setNoticeModalOpen(true)}
            className="px-4 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs flex items-center gap-2 shadow transition"
          >
            <Plus className="w-4 h-4" />
            <span>{t('dashboard.publishNotice')}</span>
          </button>
        </div>
      </div>

      {/* Empty State Banner if no assignments yet */}
      {assignments.length === 0 && (
        <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl flex items-center gap-3 text-amber-900 dark:text-amber-200 text-xs shadow-sm">
          <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
          <div>
            <span className="font-bold">{t('dashboard.noAssignmentsTitle', 'No classes assigned yet, contact admin')}</span>
            <span className="ml-2 text-amber-700 dark:text-amber-300">{t('dashboard.noAssignmentsDesc', 'Contact admin to assign sections, classes, and subjects.')}</span>
          </div>
        </div>
      )}

      {/* Stats row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <StatCard
          title={t('dashboard.section')}
          value={getSectionName(section, i18n.language) || 'Primary'}
          icon={GraduationCap}
          color="emerald"
          subtitle={getSectionShortName(section, i18n.language) || getLocalizedText(section?.shortName, i18n.language) || ''}
        />
        <StatCard
          title={t('dashboard.totalStudents')}
          value={students.length}
          icon={Users}
          color="blue"
          subtitle={t('dashboard.studentRecords')}
        />
        <StatCard
          title={t('dashboard.subject')}
          value={assignments.length}
          icon={BookOpen}
          color="amber"
          subtitle={assignments.length > 0 ? "Active teaching assignments" : t('dashboard.noAssignmentsTitle', "No classes assigned yet")}
        />
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('students')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'students'
              ? 'bg-slate-900 text-emerald-400 shadow'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>{t('dashboard.assignedClassStudents')} ({students.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('notices')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
            activeTab === 'notices'
              ? 'bg-slate-900 text-emerald-400 shadow'
              : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>{t('dashboard.tabNotices')} ({notices.length})</span>
        </button>
      </div>

      {/* Tab 1: Students Table */}
      {activeTab === 'students' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-500" />
                <span>{t('dashboard.studentRecords')} ({getSectionName(section, i18n.language)})</span>
              </h3>
              <p className="text-xs text-slate-500">Students registered in your classes and section.</p>
            </div>
            <button
              onClick={handleOpenAddStudent}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs flex items-center gap-2 shadow transition self-start sm:self-auto"
            >
              <UserPlus className="w-4 h-4" />
              <span>{t('dashboard.addClassStudent', 'Add Student to Class')}</span>
            </button>
          </div>

          <DataTable
            columns={studentColumns}
            data={students}
            searchPlaceholder={t('common.search')}
          />
        </div>
      )}

      {/* Tab 2: Section Notices */}
      {activeTab === 'notices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">{t('dashboard.manageNotices')}</h3>
            <button
              onClick={() => setNoticeModalOpen(true)}
              className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-xl flex items-center gap-1 shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('dashboard.publishNotice')}</span>
            </button>
          </div>

          <div className="space-y-3">
            {notices.map(notice => {
              const catMeta = getNoticeCategoryMeta(notice.category, i18n.language);
              return (
                <div key={notice.id} className="p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm text-xs space-y-2">
                  <div className="flex items-center justify-between text-slate-500">
                    <div className="flex items-center gap-2">
                      {notice.is_important === 1 && (
                        <span className="bg-rose-500 text-white font-bold px-2 py-0.5 rounded-full text-[10px] uppercase">
                          {t('common.badgeImportant')}
                        </span>
                      )}
                      <span className={`font-bold px-2 py-0.5 rounded-full text-[10px] ${catMeta.badgeClass}`}>
                        {catMeta.label}
                      </span>
                    </div>
                    <span>{formatLocalizedDate(notice.created_at, i18n.language)}</span>
                  </div>
                  <h4 className="font-bold text-sm text-slate-900 dark:text-white">{getLocalizedText(notice, 'title', i18n.language)}</h4>
                  <p className="text-slate-600 dark:text-slate-300">{getLocalizedText(notice, 'content', i18n.language)}</p>
                  {notice.attachment_url && (
                    <a href={notice.attachment_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-amber-600 font-bold hover:underline pt-1">
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('common.downloadPdf')}</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* MODAL 1: TEACHER EDIT PROFILE                                 */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        title={t('dashboard.editProfile', 'Edit Teacher Profile')}
      >
        <form onSubmit={handleProfileSubmit} className="space-y-4 text-xs">
          {/* Profile Picture Upload & Preview */}
          <div className="flex items-center gap-4 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div className="relative shrink-0">
              <img
                src={profileForm.photoPreview || 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=200'}
                alt="Profile Preview"
                className="w-16 h-16 rounded-2xl object-cover border-2 border-emerald-400 shadow-md"
              />
            </div>
            <div className="flex-1 space-y-1">
              <label className="block font-bold text-slate-900 dark:text-white">
                {t('dashboard.profilePicture', 'Profile Picture')}
              </label>
              <p className="text-[11px] text-slate-500">Upload JPG, PNG, or WEBP photo</p>
              <input
                type="file"
                accept="image/*"
                onChange={e => {
                  if (e.target.files?.[0]) {
                    const file = e.target.files[0];
                    setProfileForm({
                      ...profileForm,
                      photoFile: file,
                      photoPreview: URL.createObjectURL(file)
                    });
                  }
                }}
                className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:text-white file:font-semibold"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Full Name *</label>
            <input
              type="text"
              required
              value={profileForm.full_name}
              onChange={e => setProfileForm({ ...profileForm, full_name: e.target.value })}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              placeholder="e.g. Smt. Sunita R. Patil"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">{t('dashboard.education', 'Education / Qualification')} *</label>
              <input
                type="text"
                required
                value={profileForm.education}
                onChange={e => setProfileForm({ ...profileForm, education: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. M.Sc. (Maths), B.Ed."
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">{t('dashboard.experience', 'Teaching Experience')} *</label>
              <input
                type="text"
                required
                value={profileForm.experience}
                onChange={e => setProfileForm({ ...profileForm, experience: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. 8+ Years in Secondary Teaching"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Designation</label>
              <input
                type="text"
                value={profileForm.designation}
                onChange={e => setProfileForm({ ...profileForm, designation: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Senior Secondary Teacher"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Department</label>
              <input
                type="text"
                value={profileForm.department}
                onChange={e => setProfileForm({ ...profileForm, department: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="e.g. Mathematics & Science"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold mb-1">Contact Phone</label>
            <input
              type="tel"
              value={profileForm.phone}
              onChange={e => setProfileForm({ ...profileForm, phone: e.target.value })}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              placeholder="+91 94228 12345"
            />
          </div>

          <div>
            <label className="block font-semibold mb-1">Brief Bio / Introduction</label>
            <textarea
              rows="3"
              value={profileForm.bio}
              onChange={e => setProfileForm({ ...profileForm, bio: e.target.value })}
              className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              placeholder="Tell students and parents about your academic focus and passion for teaching..."
            ></textarea>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow transition mt-2"
          >
            {t('dashboard.saveProfile', 'Save Profile & Changes')}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 2: TEACHER ADD STUDENT OF THEIR CLASS                   */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={studentModalOpen}
        onClose={() => setStudentModalOpen(false)}
        title={editingStudent ? t('dashboard.editStudent', 'Edit Student Record') : t('dashboard.addClassStudent', 'Add Student to Class')}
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
                placeholder="e.g. Rohan"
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
                placeholder="e.g. Deshmukh"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">Class *</label>
              <select
                value={studentForm.class_number}
                onChange={e => setStudentForm({ ...studentForm, class_number: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
              >
                {availableClasses.map(c => (
                  <option key={c} value={c}>Class {c}</option>
                ))}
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold mb-1">G.R. Number</label>
              <input
                type="text"
                value={studentForm.gr_number}
                onChange={e => setStudentForm({ ...studentForm, gr_number: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl font-mono"
                placeholder="Auto-generated if empty"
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
            <div>
              <label className="block font-semibold mb-1">Date of Birth</label>
              <input
                type="date"
                value={studentForm.dob}
                onChange={e => setStudentForm({ ...studentForm, dob: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Parent Phone Number</label>
              <input
                type="tel"
                value={studentForm.phone}
                onChange={e => setStudentForm({ ...studentForm, phone: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="+91 98901 23456"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Address</label>
              <input
                type="text"
                value={studentForm.address}
                onChange={e => setStudentForm({ ...studentForm, address: e.target.value })}
                className="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border rounded-xl"
                placeholder="Village / Town"
              />
            </div>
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
                className="text-xs file:mr-2 file:py-1 file:px-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:text-emerald-700"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-xs shadow transition mt-2"
          >
            {editingStudent ? 'Update Student Details' : 'Add Student to Class'}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 3: NOTICE PUBLISHER                                     */}
      {/* ------------------------------------------------------------- */}
      <Modal isOpen={noticeModalOpen} onClose={() => setNoticeModalOpen(false)} title={t('dashboard.publishNotice')}>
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
            <label className="block text-xs font-semibold mb-1">{t('dashboard.attachmentPdf', 'Information PDF Attachment (Optional)')}</label>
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
              id="t_is_important"
              checked={noticeForm.is_important}
              onChange={(e) => setNoticeForm({ ...noticeForm, is_important: e.target.checked })}
              className="rounded text-amber-500 focus:ring-amber-400"
            />
            <label htmlFor="t_is_important" className="text-xs font-medium cursor-pointer">
              {t('common.badgeImportant')}
            </label>
          </div>

          <button type="submit" className="w-full py-3 bg-amber-500 text-slate-950 font-bold rounded-xl text-xs shadow hover:bg-amber-400 transition">
            {t('dashboard.publishNotice')}
          </button>
        </form>
      </Modal>

      {/* ------------------------------------------------------------- */}
      {/* MODAL 4: MARKS / PROGRESS REPORT ENTRY                        */}
      {/* ------------------------------------------------------------- */}
      <Modal
        isOpen={marksModalOpen}
        onClose={() => setMarksModalOpen(false)}
        title={section?.assessmentType === 'grade-based' ? `${t('dashboard.primarySectionCount')} (${selectedStudent?.first_name})` : `${t('dashboard.marksEntryModalTitle')} (${selectedStudent?.first_name})`}
      >
        <form onSubmit={handleSaveMarks} className="space-y-4 text-xs">
          {section?.assessmentType === 'grade-based' ? (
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

          <button type="submit" className="w-full py-3 bg-emerald-600 text-white font-bold rounded-xl text-xs shadow hover:bg-emerald-500 transition">
            {t('dashboard.saveMarks')}
          </button>
        </form>
      </Modal>

    </div>
  );
}
