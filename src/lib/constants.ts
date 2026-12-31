export const WARDS = [
  'Ward 1',
  'Ward 2',
  'Ward 3',
  'Ward 4',
  'Ward 5',
  'Other',
] as const;

export type Ward = (typeof WARDS)[number];

export const ISSUE_CATEGORIES = [
  'Muddy or cloudy water',
  'Unusual colour',
  'Unusual smell',
  'Unusual taste',
  'Visible particles',
  'Pipeline leakage',
  'Irregular water supply',
  'Low water pressure',
  'Other',
] as const;

export type IssueCategory = (typeof ISSUE_CATEGORIES)[number];

export const COMPLAINT_STATUSES = [
  'Submitted',
  'Under Review',
  'Inspection Scheduled',
  'Action In Progress',
  'Referred to Lab',
  'Resolved',
] as const;

export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const MAX_PHOTOS_PER_COMPLAINT = 3;
export const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024; // 20 MB before compression (mobile camera support)
export const MAX_COMPRESSED_IMAGE_BYTES = 3.5 * 1024 * 1024; // Safely under Vercel's 4.5 MB body limit
export const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
] as const;
export const ALLOWED_IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const;

export const MOBILE_PATTERN = /^[0-9+]+$/;
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const LAST4_PATTERN = /^[0-9]{4}$/;

export function sanitizeMobile(value: string): string {
  return value.replace(/[^0-9+]/g, '').slice(0, 15);
}

export function extractMobileLast4(mobile: string): string {
  return mobile.replace(/\D/g, '').slice(-4).padStart(4, '0');
}

export function generateComplaintId(ward: string): string {
  const year = new Date().getFullYear();
  const wardToken = ward.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6) || 'WARD';
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `AQ-${year}-${wardToken}-${rand}`;
}

export function getLocalDateTimeInputValue(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 16);
}

export interface ReportFormInput {
  citizenName: string;
  mobile: string;
  ward: Ward;
  locality: string;
  category: IssueCategory;
  description: string;
  landmark: string;
  latitude: number | null;
  longitude: number | null;
  observationDate: string;
  continuingIssue: boolean;
}

export type ReportFormErrors = Partial<
  Record<
    | 'citizenName'
    | 'mobile'
    | 'locality'
    | 'description'
    | 'landmark'
    | 'observationDate'
    | 'coordinates',
    string
  >
>;

export function validateReportInput(input: ReportFormInput): ReportFormErrors {
  const errors: ReportFormErrors = {};
  const name = input.citizenName.trim();
  if (name.length < 2 || name.length > 100) {
    errors.citizenName = 'Please enter your full name (2 to 100 characters).';
  }

  const mobileDigits = input.mobile.replace(/\D/g, '');
  if (mobileDigits.length < 10 || input.mobile.length > 15 || !MOBILE_PATTERN.test(input.mobile)) {
    errors.mobile = 'Please enter a valid 10-digit mobile number.';
  }

  const locality = input.locality.trim();
  if (locality.length < 2 || locality.length > 120) {
    errors.locality = 'Please enter your village or locality (2 to 120 characters).';
  }

  const desc = input.description.trim();
  if (desc.length < 10 || desc.length > 1500) {
    errors.description = 'Please describe what you observed (10 to 1,500 characters).';
  }

  if (input.landmark.trim().length > 200) {
    errors.landmark = 'Landmark must be 200 characters or fewer.';
  }

  if (!input.observationDate || input.observationDate.trim().length < 10) {
    errors.observationDate = 'Please select the date and time of observation.';
  }

  if (
    (input.latitude !== null && (Number.isNaN(input.latitude) || input.latitude < -90 || input.latitude > 90)) ||
    (input.longitude !== null && (Number.isNaN(input.longitude) || input.longitude < -180 || input.longitude > 180))
  ) {
    errors.coordinates = 'Coordinates must be valid latitude (-90 to 90) and longitude (-180 to 180).';
  }

  return errors;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}
