export interface WeeklyPhoto {
  src: string;
  alt: string;
  caption?: string;
  credit?: string;
}

export interface WeeklyTable {
  title: string;
  columns: string[];
  rows: string[][];
  rowHighlights?: number[];
  statusStyle?: 'chase' | 'late-models';
  dividerAfter?: number;
  caption?: string;
}

export interface WeeklyStat {
  value: string | number;
  label: string;
  detail?: string;
}

export interface WeeklyQuote {
  paragraphs: string[];
  name: string;
  role: string;
  pull?: string;
  pulls?: string[];
  emphasis?: string;
}

export interface WeeklyProgression {
  title: string;
  caption: string;
  checkpoints: Array<{ id: string; label: string }>;
  maxPosition: number;
  showPodium?: boolean;
  series: Array<{
    id: string;
    name: string;
    color: string;
    featured?: boolean;
    positions: Array<number | null>;
    classifiedFinal?: boolean;
    note?: string;
  }>;
}

export interface WeeklyComparison {
  title: string;
  caption: string;
  rows: Array<{ name: string; previous: number; current: number }>;
}

export interface WeeklyBreakdown {
  title: string;
  caption: string;
  components: Array<{ label: string; color: string }>;
  rows: Array<{ name: string; values: number[] }>;
}

export interface WeeklyCutoff {
  title: string;
  caption: string;
  cutoff: number;
  rows: Array<{ name: string; position: number; points: number }>;
}

export interface WeeklySection {
  id: string;
  label: string;
  headline: string;
  kind: 'welcome' | 'race' | 'editorial' | 'team' | 'partnership' | 'sponsors' | 'standings' | 'schedule' | 'closing';
  deck?: string;
  paragraphs?: string[];
  photo?: WeeklyPhoto;
  logo?: Pick<WeeklyPhoto, 'src' | 'alt'>;
  tables?: WeeklyTable[];
  stats?: WeeklyStat[];
  quotes?: WeeklyQuote[];
  draftQuotes?: WeeklyQuote[];
  interviewQuestion?: string;
  attribution?: Pick<WeeklyQuote, 'name' | 'role'>;
  progression?: WeeklyProgression;
  comparisons?: WeeklyComparison[];
  breakdowns?: WeeklyBreakdown[];
  cutoff?: WeeklyCutoff;
  commentary?: Array<{
    name: string;
    role: string;
    sponsor?: string;
    paragraphs?: string[];
    quote?: Pick<WeeklyQuote, 'paragraphs' | 'pulls'>;
  }>;
  partners?: Array<{
    name: string;
    role: string;
    image?: WeeklyPhoto;
    detail?: string;
  }>;
  events?: Array<{
    name: string;
    series: string;
    round?: string;
    venue: string;
    date: string;
    time: string;
    tentative?: boolean;
  }>;
  note?: string;
}

export interface WeeklyEdition {
  slug: string;
  volume: string;
  issue: string;
  date: string;
  coverage?: { start: string; end: string };
  status: 'draft' | 'published';
  type: 'regular' | 'special' | 'season-preview' | 'season-review';
  label?: string;
  headline: string;
  subheadline: string;
  summary: string;
  seoTitle?: string;
  author?: string;
  cover?: WeeklyPhoto;
  sections: WeeklySection[];
}

export const weeklyArchiveUrl = '/news/weekly/';
export const weeklyLogoUrl = '/images/weekly/aetherwing-weekly-logo.png';
export const weeklyLogoWidth = 2170;
export const weeklyLogoHeight = 725;
export const getWeeklyEditionUrl = (slug: string) => `${weeklyArchiveUrl}${encodeURIComponent(slug)}/`;

const publicationDay = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).format(new Date());

const editionFiles = import.meta.glob<WeeklyEdition>('../data/weekly/*.json', {
  eager: true,
  import: 'default',
});

export const allWeeklyEditions = Object.values(editionFiles).sort(
  (a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug),
);

export const publishedWeeklyEditions = allWeeklyEditions.filter(
  (edition) => edition.status === 'published' && edition.date <= publicationDay,
);

export const latestWeeklyEdition = publishedWeeklyEditions[0];

const dateLabel = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'long',
  timeZone: 'UTC',
});

export function formatWeeklyDate(isoDate: string) {
  return dateLabel.format(new Date(`${isoDate}T00:00:00Z`));
}

export function formatWeeklyCoverage(start: string, end: string) {
  return dateLabel.formatRange(new Date(`${start}T00:00:00Z`), new Date(`${end}T00:00:00Z`));
}
