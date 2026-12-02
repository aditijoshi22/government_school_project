import { normalizeLanguage } from './bilingual';

export const NOTICE_CATEGORIES = [
  {
    id: 'scholarship',
    label: { en: 'Scholarship', mr: 'शिष्यवृत्ती', hi: 'छात्रवृत्ति' },
    badgeClass: 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
  },
  {
    id: 'meeting',
    label: { en: 'Parent-Teacher Meeting', mr: 'पालक-शिक्षक सभा', hi: 'अभिभावक-शिक्षक बैठक' },
    badgeClass: 'bg-blue-100 dark:bg-blue-950/70 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
  },
  {
    id: 'exam',
    label: { en: 'Examination', mr: 'परीक्षा वेळापत्रक', hi: 'परीक्षा कार्यक्रम' },
    badgeClass: 'bg-purple-100 dark:bg-purple-950/70 text-purple-800 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
  },
  {
    id: 'board_exam',
    label: { en: 'SSC / HSC Board', mr: 'SSC / HSC बोर्ड', hi: 'SSC / HSC बोर्ड' },
    badgeClass: 'bg-indigo-100 dark:bg-indigo-950/70 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800'
  },
  {
    id: 'scheme',
    label: { en: 'Govt. Scheme', mr: 'शासकीय योजना', hi: 'सरकारी योजना' },
    badgeClass: 'bg-teal-100 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
  },
  {
    id: 'event',
    label: { en: 'Events & Activities', mr: 'कार्यक्रम व उपक्रम', hi: 'कार्यक्रम एवं गतिविधि' },
    badgeClass: 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
  },
  {
    id: 'holiday',
    label: { en: 'Holiday Circular', mr: 'सुट्टी परिपत्रक', hi: 'अवकाश परिपत्र' },
    badgeClass: 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
  },
  {
    id: 'general',
    label: { en: 'General', mr: 'सर्वसाधारण', hi: 'सामान्य' },
    badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
  }
];

export function getNoticeCategoryMeta(category, lang = 'en') {
  const l = normalizeLanguage(lang);
  const found = NOTICE_CATEGORIES.find(c => c.id === category);
  if (!found) {
    return {
      id: category || 'general',
      label: category || 'General',
      badgeClass: 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
    };
  }
  return {
    id: found.id,
    label: found.label[l] || found.label.en,
    badgeClass: found.badgeClass
  };
}
