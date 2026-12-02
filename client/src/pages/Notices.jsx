import React, { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import PageHeader from '../components/common/PageHeader';
import { SECTIONS_CONFIG, getSectionName, getSectionById } from '@shared/sections.config';
import { Bell, Search, FileText, Download, Radio } from 'lucide-react';
import { getLocalizedText, formatLocalizedDate } from '../utils/bilingual';
import { useRealtimeNotices } from '../hooks/useRealtimeNotices';
import { NOTICE_CATEGORIES, getNoticeCategoryMeta } from '../utils/noticeCategories';

export default function Notices() {
  const { t, i18n } = useTranslation(['notices', 'common']);
  const [notices, setNotices] = useState([]);
  const [selectedSection, setSelectedSection] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const fetchNotices = useCallback((silent = false) => {
    if (!silent) setLoading(true);
    axios.get(`/api/public/notices?section=${selectedSection}&category=${selectedCategory}&lang=${i18n.language}`)
      .then(res => {
        if (res.data.success) {
          setNotices(res.data.data);
        }
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (!silent) setLoading(false);
      });
  }, [selectedSection, selectedCategory, i18n.language]);

  useEffect(() => {
    fetchNotices(false);
  }, [fetchNotices]);

  const { isLive } = useRealtimeNotices(() => {
    fetchNotices(true);
  });

  const filteredNotices = notices.filter(n => {
    const titleText = getLocalizedText(n, 'title', i18n.language) || '';
    const contentText = getLocalizedText(n, 'content', i18n.language) || '';
    const term = searchTerm.toLowerCase();
    return (
      titleText.toLowerCase().includes(term) ||
      contentText.toLowerCase().includes(term) ||
      (n.title_en && n.title_en.toLowerCase().includes(term)) ||
      (n.title_mr && n.title_mr.toLowerCase().includes(term)) ||
      (n.title_hi && n.title_hi.toLowerCase().includes(term))
    );
  });

  return (
    <div className="space-y-12 pb-16">
      <PageHeader
        title={t('notices.pageTitle')}
        subtitle={t('notices.pageSubtitle')}
        badgeText={t('notices.badge')}
      />

      <div className="max-w-7xl mx-auto px-4 space-y-6">

        {/* Live Indicator + Controls Bar */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
            {/* Section Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
              <button
                onClick={() => setSelectedSection('all')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  selectedSection === 'all'
                    ? 'bg-slate-900 text-amber-400 shadow'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t('common.allSections')}
              </button>
              {SECTIONS_CONFIG.map(s => (
                <button
                  key={s.id}
                  onClick={() => setSelectedSection(s.id)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold transition border whitespace-nowrap ${
                    selectedSection === s.id
                      ? 'text-white shadow'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                  }`}
                  style={{
                    backgroundColor: selectedSection === s.id ? s.themeColor : undefined,
                    borderColor: selectedSection === s.id ? s.themeColor : undefined
                  }}
                >
                  {getSectionName(s, i18n.language)}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 w-full md:w-auto">
              {/* Real-Time Status Badge */}
              <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold border shrink-0 ${
                isLive
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-500'
              }`}>
                <Radio className={`w-3.5 h-3.5 ${isLive ? 'text-emerald-500 animate-pulse' : ''}`} />
                <span>{t('notices.liveUpdates', 'Real-Time Live Feed')}</span>
              </div>

              {/* Search Box */}
              <div className="relative flex-1 md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  placeholder={t('common.search')}
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-white"
                />
              </div>
            </div>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
                selectedCategory === 'all'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {t('notices.allCategories', 'All Categories')}
            </button>
            {NOTICE_CATEGORIES.map(cat => {
              const catMeta = getNoticeCategoryMeta(cat.id, i18n.language);
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition whitespace-nowrap ${
                    selectedCategory === cat.id
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {catMeta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Notices List */}
        <div className="space-y-4">
          {loading ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-400 animate-pulse">
              {t('common.loading', 'Loading data...')}
            </div>
          ) : filteredNotices.length > 0 ? (
            filteredNotices.map(notice => {
              const noticeTitle = getLocalizedText(notice, 'title', i18n.language);
              const noticeContent = getLocalizedText(notice, 'content', i18n.language);
              const catMeta = getNoticeCategoryMeta(notice.category, i18n.language);
              const secObj = notice.section_id ? getSectionById(notice.section_id) : null;

              return (
                <div key={notice.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-6 shadow-sm hover:shadow-md transition space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      {notice.is_important === 1 && (
                        <span className="bg-rose-500 text-white font-extrabold text-[10px] px-2.5 py-0.5 rounded-full uppercase tracking-wider animate-pulse">
                          {t('common.badgeImportant')}
                        </span>
                      )}
                      <span className={`font-semibold px-2.5 py-0.5 rounded-full text-[10px] ${catMeta.badgeClass}`}>
                        {catMeta.label}
                      </span>
                      <span className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold px-2.5 py-0.5 rounded-full text-[10px]">
                        {secObj ? getSectionName(secObj, i18n.language) : t('common.allSections')}
                      </span>
                    </div>
                    <span className="text-slate-400 font-medium">
                      {formatLocalizedDate(notice.created_at, i18n.language)}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 dark:text-white leading-snug flex items-start gap-2">
                    <Bell className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                    <span>{noticeTitle}</span>
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {noticeContent}
                  </p>

                  {notice.attachment_url && (
                    <div className="pt-2">
                      <a
                        href={notice.attachment_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-900 dark:text-white font-bold text-xs px-4 py-2 rounded-xl transition border border-slate-200 dark:border-slate-700"
                      >
                        <FileText className="w-4 h-4 text-amber-500" />
                        <span>{t('common.downloadPdf')}</span>
                        <Download className="w-3.5 h-3.5 text-slate-400 ml-1" />
                      </a>
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-12 text-center text-slate-400">
              {t('notices.noNotices')}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
