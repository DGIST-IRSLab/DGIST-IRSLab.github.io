export type ThemeMode = 'light' | 'dark' | 'system';

export interface ResearchPaperRef {
  label: string;
  url?: string;
}

export interface ResearchFigure {
  label: string;
  image: string;
  alt?: string;
  description?: string;
  papers?: ResearchPaperRef[];
}

export interface ResearchTopic {
  id: string;
  title: string;
  shortTitle: string;
  question: string;
  summary: string;
  description: string[];
  keywords: string[];
  image: string;
  imageCaption: string;
  highlights: string[];
  figures?: ResearchFigure[];
}

export interface ResearchProject {
  id: string;
  title: string;
  agency: string;
  agencyBadge?: string;
  period: string;
  topicId?: string;
  description?: string;
  status: 'ongoing' | 'completed';
}

export interface Publication {
  id: string;
  title: string;
  authors: string[];
  labAuthors?: string[]; // names that belong to IRS lab to highlight
  venue: string;
  venueShort?: string;
  year: number;
  type: 'conference' | 'journal' | 'workshop';
  mainFigure?: string;
  mainFigureAlt?: string;
  isTopConf?: boolean;
  isSCI?: boolean;
  isOral?: boolean;
  isTop5Percent?: boolean;
  isAward?: boolean;
  customBadge?: string;
  pdfUrl?: string;
  projectUrl?: string;
  codeUrl?: string;
  videoUrl?: string;
  bibtex?: string;
  isDomestic?: boolean;
}

export interface Person {
  id: string;
  name: string;
  nameKr?: string;
  role: 'Professor' | 'Postdoc Fellow' | 'Ph.D. Student' | 'Integrated M.S./Ph.D.' | 'Integrated Ph.D.' | 'Joint MS & PhD' | 'MS Student' | 'Undergraduate Researcher' | 'Alumni';
  title: string;
  photo: string;
  specialPhoto?: string;
  specialPhotoObjectPosition?: string;
  email?: string;
  phone?: string;
  room?: string;
  bio?: string;
  researchInterests?: string[];
  education?: string[];
  experience?: string[];
  website?: string;
  googleScholar?: string;
  github?: string;
  linkedin?: string;
  cvUrl?: string;
  alumniDestination?: string;
  alumniPeriod?: string;
  alumniLogo?: string;
  alumniLogoDark?: string;
}

export interface InternGroup {
  period: string;
  names: string[];
}

export interface HardwareSpec {
  label: string;
  value: string;
}

export interface HardwareMember {
  id: string;
  name: string;
  role: string;
  vendor?: string;
  specs?: HardwareSpec[];
  photo?: string;
  specialPhoto?: string;
  url?: string;
  badgeVariant?: 'radar' | 'capture' | 'imaging' | 'sdr' | 'thermal' | 'robot' | 'upcoming';
  photoFit?: 'contain' | 'cover';
  wearSuit?: boolean;
  isComingSoon?: boolean;
}

export interface NewsItem {
  id: string;
  date: string; // "2026.08"
  category: 'PAPER' | 'AWARD' | 'GRANT' | 'PEOPLE' | 'TALK' | 'NEWS';
  title: string;
  description?: string;
  link?: string;
  highlight?: boolean;
}

export interface GalleryFolderItem {
  id: string;
  title: string;
  date: string;
  folder: string;
}

export interface GalleryFolder extends GalleryFolderItem {
  images: {
    src: string;
    caption?: string;
  }[];
}

export interface BlogManifestItem {
  slug: string;
  title: string;
  date: string;
  category?: string;
  authors: string[];
  summary: string;
  thumbnail?: string;
  draft: boolean;
}

export interface BlogPostPayload extends BlogManifestItem {
  html: string;
}

export interface ResolvedBlogAuthor {
  raw: string;
  displayName: string;
  isLabMember: boolean;
  personId?: string;
  photo?: string;
  roleTitle?: string;
  isPI?: boolean;
}


