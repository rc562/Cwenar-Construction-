export type JobStatus = "estimating" | "active" | "punch_list" | "completed";

export type FileCategory =
  | "plans"
  | "estimates"
  | "specs"
  | "proposals"
  | "photos"
  | "notes"
  | "permits"
  | "other";

export type MeasurementCategory =
  | "dimensions"
  | "rough_opening"
  | "takeoff"
  | "structural"
  | "finish"
  | "site";

export interface JobRecord {
  id: string;
  name: string;
  client_name: string;
  address: string;
  phone: string;
  status: JobStatus;
  scope_summary: string;
  notes: string;
  is_sample: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
  file_count?: number;
  measurement_count?: number;
}

export interface MeasurementRecord {
  id: string;
  job_id: string;
  job_name?: string;
  area: string;
  label: string;
  value: string;
  unit: string;
  category: MeasurementCategory;
  notes: string;
  source_file_id: string | null;
  source_filename?: string | null;
  is_sample: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface SpreadsheetPreview {
  sheets: Array<{
    name: string;
    rows: string[][];
  }>;
}

export interface NativeFileRecord {
  id: string;
  job_id: string | null;
  job_name?: string | null;
  filename: string;
  original_ext: string;
  mime_type: string;
  size_bytes: number;
  category: FileCategory;
  tags: string;
  description: string;
  extracted_text: string;
  extraction_status: "indexed" | "partial" | "manual_only" | "none";
  preview_json: string;
  upload_complete: boolean;
  is_sample: boolean;
  uploaded_by: string;
  created_at: string;
  updated_at: string;
}

export interface BotCitation {
  kind: "job" | "measurement" | "file" | "calculator" | "reference";
  id?: string;
  jobId?: string | null;
  title: string;
  subtitle?: string;
  excerpt?: string;
}

export interface BotThreadRecord {
  id: string;
  title: string;
  job_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface BotMessageRecord {
  id: string;
  thread_id: string;
  role: "user" | "assistant";
  content: string;
  citations: BotCitation[];
  engine: "openai" | "smart-search";
  created_at: string;
}

export const JOB_STATUS_META: Record<
  JobStatus,
  { label: string; badgeClass: string }
> = {
  estimating: {
    label: "Estimating",
    badgeClass: "bg-amber-100 text-amber-950 border-amber-300",
  },
  active: {
    label: "Active Build",
    badgeClass: "bg-emerald-100 text-emerald-950 border-emerald-300",
  },
  punch_list: {
    label: "Punch List",
    badgeClass: "bg-sky-100 text-sky-950 border-sky-300",
  },
  completed: {
    label: "Completed",
    badgeClass: "bg-stone-200 text-stone-800 border-stone-300",
  },
};

export const FILE_CATEGORY_META: Record<FileCategory, { label: string }> = {
  plans: { label: "Plans & Blueprints" },
  estimates: { label: "Estimates & Takeoffs" },
  specs: { label: "Spec Sheets" },
  proposals: { label: "Proposals & Contracts" },
  photos: { label: "Site Photos" },
  notes: { label: "Field Notes" },
  permits: { label: "Permits & Inspections" },
  other: { label: "Other Native Files" },
};

export const MEASUREMENT_CATEGORY_META: Record<
  MeasurementCategory,
  { label: string }
> = {
  dimensions: { label: "Dimensions" },
  rough_opening: { label: "Rough Opening" },
  takeoff: { label: "Material Takeoff" },
  structural: { label: "Structural" },
  finish: { label: "Finish & Cabinetry" },
  site: { label: "Site & Footings" },
};

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const CHUNK_SIZE_BYTES = 1500 * 1024; // 1.5 MB binary (~2 MB base64) per request
