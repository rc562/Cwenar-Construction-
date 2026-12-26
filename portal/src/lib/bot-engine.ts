import { sql } from "./db";
import type {
  BotCitation,
  JobRecord,
  MeasurementRecord,
  NativeFileRecord,
} from "./types";

const STOP_WORDS = new Set([
  "a", "an", "the", "is", "are", "was", "were", "be", "been", "being",
  "what", "whats", "what's", "which", "who", "where", "when", "how", "why",
  "do", "does", "did", "can", "could", "would", "should", "will", "shall",
  "for", "of", "on", "in", "at", "to", "from", "by", "with", "about",
  "into", "over", "under", "and", "or", "but", "not", "no", "yes",
  "me", "my", "our", "we", "us", "you", "your", "they", "them", "their",
  "it", "its", "this", "that", "these", "those", "there", "here",
  "need", "needs", "want", "tell", "show", "find", "get", "give", "list",
  "all", "any", "some", "many", "much", "please", "hey", "hi", "hello",
  "job", "jobs", "file", "files", "project", "projects", "cwenar",
]);

const SYNONYM_GROUPS: string[][] = [
  ["ro", "rough", "opening", "openings", "cutout", "alcove"],
  ["fridge", "refrigerator", "subzero", "sub-zero"],
  ["hood", "vent", "exhaust", "duct", "range"],
  ["bath", "bathroom", "shower", "vanity", "sink", "tile", "drain"],
  ["kitchen", "island", "cabinet", "cabinets", "counter", "quartzite", "appliance"],
  ["roof", "roofing", "shingle", "shingles", "squares", "ridge", "pitch", "metal", "standing"],
  ["siding", "hardie", "clapboard", "exterior", "trim"],
  ["window", "windows", "andersen", "dormer", "dormers"],
  ["garage", "overhead", "door", "doors", "bay"],
  ["concrete", "footing", "footings", "pier", "piers", "sonotube", "frost", "yard", "yards", "pour"],
  ["lumber", "framing", "timber", "post", "posts", "beam", "lvl", "sheathing", "truss", "cedar", "fir"],
  ["floor", "flooring", "hardwood", "oak", "subfloor", "sqft", "square", "footprint", "area"],
  ["estimate", "takeoff", "material", "materials", "quantity", "order", "spec", "specs"],
  ["permit", "inspection", "code", "township", "address", "phone", "client", "contact"],
];

const SYNONYM_MAP = new Map<string, string[]>();
for (const group of SYNONYM_GROUPS) {
  for (const word of group) {
    SYNONYM_MAP.set(word, group);
  }
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\-'"]+/g, " ")
    .split(/\s+/)
    .map((t) => t.replace(/^['"-]+|['"-]+$/g, ""))
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function expandTokens(tokens: string[]): { primary: Set<string>; expanded: Set<string> } {
  const primary = new Set(tokens);
  const expanded = new Set<string>();
  for (const t of tokens) {
    const group = SYNONYM_MAP.get(t);
    if (group) {
      for (const s of group) {
        if (!primary.has(s)) expanded.add(s);
      }
    }
  }
  return { primary, expanded };
}

function parseLengthToFeet(raw: string): number | null {
  const s = raw.trim().toLowerCase();
  // e.g. 14'8", 14' 8.5", 14ft 8in, 14 feet 8 inches
  const ftIn = s.match(
    /^(\d+(?:\.\d+)?)\s*(?:'|ft|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)?)?$/,
  );
  if (ftIn) {
    const ft = parseFloat(ftIn[1]);
    const inch = ftIn[2] ? parseFloat(ftIn[2]) : 0;
    return ft + inch / 12;
  }
  // e.g. 14-8 (only when explicit) or pure inches: 36", 36 in
  const onlyIn = s.match(/^(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches)$/);
  if (onlyIn) {
    return parseFloat(onlyIn[1]) / 12;
  }
  const plain = s.match(/^(\d+(?:\.\d+)?)$/);
  if (plain) {
    return parseFloat(plain[1]);
  }
  return null;
}

function formatFeetInches(feet: number): string {
  const totalInches = Math.round(feet * 12 * 8) / 8;
  const wholeFeet = Math.floor(totalInches / 12);
  const remInches = +(totalInches - wholeFeet * 12).toFixed(2);
  return `${wholeFeet}' ${remInches}" (${feet.toFixed(2)} ft)`;
}

interface MathResult {
  summary: string;
  citation: BotCitation;
}

function tryConstructionMath(question: string): MathResult | null {
  const q = question.trim();
  const lower = q.toLowerCase();

  // 1. Unit conversion: inches to feet
  const inToFt = lower.match(
    /(\d+(?:\.\d+)?)\s*(?:in|inch|inches|")\s*(?:to|in|=|into)\s*(?:ft|feet|foot)/,
  );
  if (inToFt) {
    const inches = parseFloat(inToFt[1]);
    const feet = inches / 12;
    return {
      summary: `**Conversion:** ${inches}" = **${formatFeetInches(feet)}**`,
      citation: {
        kind: "calculator",
        title: "Built-in Field Calculator",
        subtitle: "Inches to Feet & Inches",
      },
    };
  }

  // 2. Concrete volume: L x W x depth(in)
  const concreteMatch = q.match(
    /(\d+(?:\.\d+)?(?:\s*(?:'|ft|feet)\s*(?:\d+(?:\.\d+)?\s*(?:"|in)?)?)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?(?:\s*(?:'|ft|feet)\s*(?:\d+(?:\.\d+)?\s*(?:"|in)?)?)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?)\s*(?:"|in|inch|inches|ft|feet)?/i,
  );
  if (
    concreteMatch &&
    (lower.includes("concrete") ||
      lower.includes("yard") ||
      lower.includes("cu yd") ||
      lower.includes("slab") ||
      lower.includes("pour") ||
      lower.includes("gravel") ||
      lower.includes("depth") ||
      lower.includes("thick"))
  ) {
    const l = parseLengthToFeet(concreteMatch[1]);
    const w = parseLengthToFeet(concreteMatch[2]);
    const dNum = parseFloat(concreteMatch[3]);
    const depthIsFeet = /\d\s*(?:ft|feet)\b/i.test(concreteMatch[0].slice(concreteMatch[0].lastIndexOf(concreteMatch[3])));
    const dFeet = depthIsFeet ? dNum : dNum / 12;
    if (l && w && dFeet > 0) {
      const cuFt = l * w * dFeet;
      const cuYd = cuFt / 27;
      const cuYdWaste = cuYd * 1.1;
      const bags80 = Math.ceil(cuFt / 0.6);
      return {
        summary: [
          `**Concrete / Volume Calculation** (${l.toFixed(2)} ft × ${w.toFixed(2)} ft × ${(dFeet * 12).toFixed(1)}" thick):`,
          `- **Exact Volume:** ${cuYd.toFixed(2)} cubic yards (${cuFt.toFixed(1)} cu ft)`,
          `- **Order w/ 10% Waste:** **${cuYdWaste.toFixed(2)} cubic yards**`,
          `- **Bagged Alternative:** ~${bags80} bags of 80 lb concrete mix`,
        ].join("\n"),
        citation: {
          kind: "calculator",
          title: "Built-in Field Calculator",
          subtitle: "Concrete & Volume Takeoff",
        },
      };
    }
  }

  // 3. Area calculation: L x W (with optional waste %)
  const dimMatch = q.match(
    /(\d+(?:\.\d+)?\s*(?:'|ft|feet)\s*(?:\d+(?:\.\d+)?\s*(?:"|in|inches)?)?|\d+(?:\.\d+)?\s*(?:"|in|inches)?)\s*(?:x|×|by)\s*(\d+(?:\.\d+)?\s*(?:'|ft|feet)\s*(?:\d+(?:\.\d+)?\s*(?:"|in|inches)?)?|\d+(?:\.\d+)?\s*(?:"|in|inches)?)/i,
  );
  const asksCalc =
    lower.includes("sq") ||
    lower.includes("area") ||
    lower.includes("waste") ||
    lower.includes("convert") ||
    lower.includes("calculate") ||
    lower.includes("how many") ||
    lower.includes("sheets") ||
    lower.includes("plywood") ||
    lower.includes("drywall") ||
    lower.includes("flooring") ||
    lower.includes("hardwood") ||
    lower.includes("tile") ||
    lower.includes("squares") ||
    lower.includes("shingle");

  if (dimMatch && asksCalc) {
    const l = parseLengthToFeet(dimMatch[1]);
    const w = parseLengthToFeet(dimMatch[2]);
    if (l && w && l > 0 && w > 0) {
      const wasteMatch = lower.match(/(\d+(?:\.\d+)?)\s*%/);
      const wastePct = wasteMatch ? parseFloat(wasteMatch[1]) : 10;
      const netSqFt = l * w;
      const withWaste = netSqFt * (1 + wastePct / 100);
      const sheets4x8 = Math.ceil(withWaste / 32);
      const roofingSquares = (withWaste / 100).toFixed(2);
      return {
        summary: [
          `**Area Calculation** (${formatFeetInches(l)} × ${formatFeetInches(w)}):`,
          `- **Net Area:** **${netSqFt.toFixed(1)} sq ft**`,
          `- **With ${wastePct}% Waste:** **${withWaste.toFixed(1)} sq ft**`,
          `- **4×8 Sheets (32 sq ft ea):** ${sheets4x8} sheets · **Roofing Squares:** ${roofingSquares} sq`,
        ].join("\n"),
        citation: {
          kind: "calculator",
          title: "Built-in Field Calculator",
          subtitle: `Area & ${wastePct}% Waste Takeoff`,
        },
      };
    }
  }

  return null;
}

interface ReferenceResult {
  summary: string;
  citation: BotCitation;
}

function tryConstructionReference(question: string): ReferenceResult | null {
  const lower = question.toLowerCase();

  if (lower.includes("stair") || lower.includes("riser") || lower.includes("tread")) {
    return {
      summary: [
        "**Residential Stair Code Quick Reference (IRC R311.7):**",
        "- **Max Riser Height:** 7-3/4\" (variance ≤ 3/8\" between largest & smallest)",
        "- **Min Tread Depth:** 10\" (11\" min without nosing)",
        "- **Min Clear Width:** 36\" · **Min Headroom:** 6'-8\"",
        "- **Handrail Height:** 34\" to 38\" measured vertically from tread nosing",
      ].join("\n"),
      citation: {
        kind: "reference",
        title: "Cwenar Field Quick Reference",
        subtitle: "IRC Residential Stair Dimensions",
      },
    };
  }

  if (lower.includes("nominal") || (lower.includes("actual") && (lower.includes("lumber") || lower.includes("2x")))) {
    return {
      summary: [
        "**Dimensional Lumber — Nominal vs. Actual Sizes:**",
        "- **2×4** = 1-1/2\" × 3-1/2\" · **2×6** = 1-1/2\" × 5-1/2\"",
        "- **2×8** = 1-1/2\" × 7-1/4\" · **2×10** = 1-1/2\" × 9-1/4\" · **2×12** = 1-1/2\" × 11-1/4\"",
        "- **4×4** = 3-1/2\" × 3-1/2\" · **6×6** = 5-1/2\" × 5-1/2\" · **1×6** = 3/4\" × 5-1/2\"",
      ].join("\n"),
      citation: {
        kind: "reference",
        title: "Cwenar Field Quick Reference",
        subtitle: "Nominal vs. Actual Lumber Sizes",
      },
    };
  }

  if (lower.includes("pitch") && (lower.includes("multiplier") || lower.includes("factor") || lower.includes("roof"))) {
    return {
      summary: [
        "**Roof Pitch Multipliers (for converting flat footprint to sloped roof area):**",
        "- **4/12:** 1.054 · **5/12:** 1.083 · **6/12:** 1.118",
        "- **7/12:** 1.158 · **8/12:** 1.202 · **9/12:** 1.250",
        "- **10/12:** 1.302 · **12/12:** 1.414",
      ].join("\n"),
      citation: {
        kind: "reference",
        title: "Cwenar Field Quick Reference",
        subtitle: "Roof Pitch Slope Multipliers",
      },
    };
  }

  if (lower.includes("frost") && (lower.includes("depth") || lower.includes("line") || lower.includes("footing"))) {
    return {
      summary:
        "**Bucks County / PA Frost Depth Reference:** Minimum 36\" below finished grade per PA UCC, with several Bucks County townships (including Solebury and Buckingham) commonly requiring **42\"** depending on soil conditions — always confirm on the approved permit drawings.",
      citation: {
        kind: "reference",
        title: "Cwenar Field Quick Reference",
        subtitle: "PA / Bucks County Frost Depth",
      },
    };
  }

  return null;
}

interface ScoredJob {
  job: JobRecord;
  score: number;
}

interface ScoredMeasurement {
  measurement: MeasurementRecord;
  score: number;
}

interface ScoredFile {
  file: NativeFileRecord;
  score: number;
  excerpts: string[];
}

function scoreText(
  text: string,
  primary: Set<string>,
  expanded: Set<string>,
  phraseLower: string,
): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  let score = 0;
  let primaryHits = 0;
  if (phraseLower.length >= 4 && lower.includes(phraseLower)) {
    score += 14;
  }
  for (const token of primary) {
    if (lower.includes(token)) {
      primaryHits += 1;
      score += 6;
      // Bonus for exact word boundary
      if (new RegExp(`\\b${token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`).test(lower)) {
        score += 4;
      }
    }
  }
  // Reward documents that match multiple distinct query words (e.g. "living" + "picture" + "window")
  if (primaryHits >= 2) {
    score += primaryHits * primaryHits * 3;
  }
  for (const syn of expanded) {
    if (lower.includes(syn)) {
      score += 1.5;
    }
  }
  return score;
}

function extractMatchingLines(
  text: string,
  primary: Set<string>,
  expanded: Set<string>,
  maxLines = 5,
): string[] {
  if (!text) return [];
  const lines = text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const scored = lines
    .map((line) => ({
      line,
      score: scoreText(line, primary, expanded, ""),
    }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  const unique: string[] = [];
  for (const item of scored) {
    const clipped =
      item.line.length > 260 ? item.line.slice(0, 257) + "…" : item.line;
    if (!unique.includes(clipped)) {
      unique.push(clipped);
    }
    if (unique.length >= maxLines) break;
  }
  return unique;
}

function formatMeasurementValue(value: string, unit: string): string {
  const v = value.trim();
  const u = unit.trim();
  if (!u) return v;
  const lowerV = v.toLowerCase();
  const lowerU = u.toLowerCase();
  if (lowerV.includes(lowerU)) return v;
  if ((lowerU === "in" || lowerU === "in/ft") && (v.includes('"') || v.includes("'"))) {
    return v;
  }
  return `${v} ${u}`;
}

export interface BotAnswerResult {
  answer: string;
  citations: BotCitation[];
  engine: "openai" | "smart-search";
}

export async function answerQuestion(params: {
  question: string;
  jobId?: string | null;
  history?: Array<{ role: "user" | "assistant"; content: string }>;
}): Promise<BotAnswerResult> {
  const question = params.question.trim();
  const scopedJobId = params.jobId || null;

  const [jobs, measurements, files] = await Promise.all([
    scopedJobId
      ? sql<JobRecord>(
          `select id, name, client_name, address, phone, status, scope_summary, notes, is_sample, created_by, created_at, updated_at
           from jobs where id = $1`,
          [scopedJobId],
        )
      : sql<JobRecord>(
          `select id, name, client_name, address, phone, status, scope_summary, notes, is_sample, created_by, created_at, updated_at
           from jobs order by updated_at desc limit 100`,
        ),
    scopedJobId
      ? sql<MeasurementRecord>(
          `select m.id, m.job_id, j.name as job_name, m.area, m.label, m.value, m.unit, m.category, m.notes, m.source_file_id, f.filename as source_filename, m.is_sample, m.created_by, m.created_at, m.updated_at
           from measurements m
           join jobs j on j.id = m.job_id
           left join native_files f on f.id = m.source_file_id
           where m.job_id = $1
           order by m.area asc, m.label asc`,
          [scopedJobId],
        )
      : sql<MeasurementRecord>(
          `select m.id, m.job_id, j.name as job_name, m.area, m.label, m.value, m.unit, m.category, m.notes, m.source_file_id, f.filename as source_filename, m.is_sample, m.created_by, m.created_at, m.updated_at
           from measurements m
           join jobs j on j.id = m.job_id
           left join native_files f on f.id = m.source_file_id
           order by m.updated_at desc limit 400`,
        ),
    scopedJobId
      ? sql<NativeFileRecord>(
          `select f.id, f.job_id, j.name as job_name, f.filename, f.original_ext, f.mime_type, f.size_bytes, f.category, f.tags, f.description, f.extracted_text, f.extraction_status, '' as preview_json, f.upload_complete, f.is_sample, f.uploaded_by, f.created_at, f.updated_at
           from native_files f
           left join jobs j on j.id = f.job_id
           where f.upload_complete = true and (f.job_id = $1 or f.job_id is null)
           order by f.created_at desc limit 120`,
          [scopedJobId],
        )
      : sql<NativeFileRecord>(
          `select f.id, f.job_id, j.name as job_name, f.filename, f.original_ext, f.mime_type, f.size_bytes, f.category, f.tags, f.description, f.extracted_text, f.extraction_status, '' as preview_json, f.upload_complete, f.is_sample, f.uploaded_by, f.created_at, f.updated_at
           from native_files f
           left join jobs j on j.id = f.job_id
           where f.upload_complete = true
           order by f.created_at desc limit 200`,
        ),
  ]);

  const tokens = tokenize(question);
  const { primary, expanded } = expandTokens(tokens);
  const phraseLower = question.toLowerCase().replace(/[?!.]+$/, "");

  const mathResult = tryConstructionMath(question);
  const refResult = tryConstructionReference(question);

  // Detect if user mentioned a specific job by name/town when not already scoped
  const GENERIC_JOB_WORDS = new Set([
    "road", "street", "lane", "drive", "avenue", "court", "circle", "place",
    "way", "blvd", "home", "house", "residence", "estate", "renovation",
    "remodel", "addition", "sample", "client", "custom", "primary", "kitchen",
    "bath", "garage", "porch", "new", "hope", "bucks", "county", "pa",
  ]);
  const detectedJobIds = new Set<string>();
  if (scopedJobId) {
    detectedJobIds.add(scopedJobId);
  } else {
    for (const job of jobs) {
      const jobWords = tokenize(`${job.name} ${job.address} ${job.client_name}`);
      for (const jw of jobWords) {
        if (jw.length >= 4 && !GENERIC_JOB_WORDS.has(jw) && primary.has(jw)) {
          detectedJobIds.add(job.id);
        }
      }
    }
  }

  const scoredJobs: ScoredJob[] = jobs
    .filter((job) => detectedJobIds.size === 0 || detectedJobIds.has(job.id))
    .map((job) => {
      const blob = `${job.name} ${job.client_name} ${job.address} ${job.phone} ${job.status} ${job.scope_summary} ${job.notes}`;
      let score = scoreText(blob, primary, expanded, phraseLower);
      if (detectedJobIds.has(job.id)) score += 10;
      if (scopedJobId === job.id) score += 6;
      return { job, score };
    })
    .filter((s) => s.score > 0 || scopedJobId !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const rawMeasurements: ScoredMeasurement[] = measurements
    .filter((m) => detectedJobIds.size === 0 || detectedJobIds.has(m.job_id))
    .map((m) => {
      const blob = `${m.job_name ?? ""} ${m.area} ${m.label} ${m.value} ${m.unit} ${m.category} ${m.notes}`;
      let score = scoreText(blob, primary, expanded, phraseLower);
      // Extra boost for direct hits on label/area
      score += scoreText(`${m.area} ${m.label}`, primary, expanded, "") * 0.8;
      return { measurement: m, score };
    })
    .filter((s) => s.score >= 5)
    .sort((a, b) => b.score - a.score);

  const topMeasScore = rawMeasurements[0]?.score ?? 0;
  const scoredMeasurements = rawMeasurements
    .filter((s, idx) => idx < 2 || s.score >= topMeasScore * 0.45)
    .slice(0, 8);

  const rawFiles: ScoredFile[] = files
    .filter((f) => detectedJobIds.size === 0 || (f.job_id !== null && detectedJobIds.has(f.job_id)))
    .map((f) => {
      const metaBlob = `${f.filename} ${f.category} ${f.tags} ${f.description} ${f.job_name ?? ""}`;
      const score =
        scoreText(metaBlob, primary, expanded, phraseLower) * 1.4 +
        scoreText(f.extracted_text.slice(0, 30_000), primary, expanded, phraseLower);
      const excerpts = extractMatchingLines(f.extracted_text, primary, expanded, 4);
      return { file: f, score, excerpts };
    })
    .filter((s) => s.score >= 5 || s.excerpts.length > 0)
    .sort((a, b) => b.score - a.score);

  const topFileScore = rawFiles[0]?.score ?? 0;
  const scoredFiles = rawFiles
    .filter((s, idx) => idx === 0 || s.score >= topFileScore * 0.45)
    .slice(0, 4);

  // If user asks for a general overview ("list all jobs", "summarize", "what measurements do we have")
  const wantsBroadSummary =
    /\b(all|list|summary|summarize|overview|everything|status|what jobs|what files)\b/i.test(
      question,
    );

  // Build citations from top matches
  const citations: BotCitation[] = [];
  if (mathResult) citations.push(mathResult.citation);
  if (refResult) citations.push(refResult.citation);

  for (const sm of scoredMeasurements.slice(0, 6)) {
    citations.push({
      kind: "measurement",
      id: sm.measurement.id,
      jobId: sm.measurement.job_id,
      title: `${sm.measurement.label}: ${formatMeasurementValue(sm.measurement.value, sm.measurement.unit)}`,
      subtitle: `${sm.measurement.job_name ?? "Job"} · ${sm.measurement.area || "General"}`,
      excerpt: sm.measurement.notes || undefined,
    });
  }

  for (const sf of scoredFiles.slice(0, 4)) {
    citations.push({
      kind: "file",
      id: sf.file.id,
      jobId: sf.file.job_id,
      title: sf.file.filename,
      subtitle: sf.file.job_name ? `${sf.file.job_name} · ${sf.file.category}` : `Company File · ${sf.file.category}`,
      excerpt: sf.excerpts[0] || sf.file.description || undefined,
    });
  }

  for (const sj of scoredJobs.slice(0, 3)) {
    citations.push({
      kind: "job",
      id: sj.job.id,
      jobId: sj.job.id,
      title: sj.job.name,
      subtitle: sj.job.address || sj.job.status,
    });
  }

  // Try OpenAI when OPENAI_API_KEY is configured
  const apiKey = process.env.OPENAI_API_KEY?.trim() ?? "";
  if (apiKey !== "") {
    try {
      const contextBlocks: string[] = [];

      if (mathResult) {
        contextBlocks.push(`CALCULATED MATH RESULT:\n${mathResult.summary}`);
      }
      if (refResult) {
        contextBlocks.push(`QUICK FIELD REFERENCE:\n${refResult.summary}`);
      }

      const jobsForPrompt =
        scoredJobs.length > 0 ? scoredJobs.map((s) => s.job) : jobs.slice(0, 8);
      if (jobsForPrompt.length > 0) {
        contextBlocks.push(
          "JOBS:\n" +
            jobsForPrompt
              .map(
                (j) =>
                  `- ${j.name} (${j.status}${j.is_sample ? ", SAMPLE" : ""}) | Address: ${j.address || "N/A"} | Client: ${j.client_name || "N/A"} | Phone: ${j.phone || "N/A"}\n  Scope: ${j.scope_summary || "N/A"}\n  Field Notes: ${j.notes || "None"}`,
              )
              .join("\n"),
        );
      }

      const measForPrompt =
        scoredMeasurements.length > 0
          ? scoredMeasurements.map((s) => s.measurement)
          : measurements.slice(0, 20);
      if (measForPrompt.length > 0) {
        contextBlocks.push(
          "RECORDED MEASUREMENTS & TAKEOFFS:\n" +
            measForPrompt
              .map(
                (m) =>
                  `- [${m.job_name ?? "Job"}] ${m.area ? `${m.area} — ` : ""}${m.label}: ${m.value}${m.unit ? ` ${m.unit}` : ""}${m.notes ? ` (${m.notes})` : ""}${m.source_filename ? ` [File: ${m.source_filename}]` : ""}`,
              )
              .join("\n"),
        );
      }

      const filesForPrompt =
        scoredFiles.length > 0
          ? scoredFiles
          : files.slice(0, 5).map((f) => ({
              file: f,
              score: 1,
              excerpts: f.extracted_text.split("\n").slice(0, 10),
            }));
      if (filesForPrompt.length > 0) {
        contextBlocks.push(
          "NATIVE FILES & EXTRACTED CONTENT:\n" +
            filesForPrompt
              .map((sf) => {
                const body =
                  sf.excerpts.length > 0
                    ? sf.excerpts.join("\n")
                    : sf.file.extracted_text.slice(0, 1800) || sf.file.description || "(No extracted text yet)";
                return `--- File: ${sf.file.filename} (Job: ${sf.file.job_name ?? "Company General"}, Category: ${sf.file.category}) ---\nNotes: ${sf.file.description || "None"}\nContent:\n${body}`;
              })
              .join("\n\n"),
        );
      }

      const recentHistory = (params.history ?? []).slice(-6).map((h) => ({
        role: h.role,
        content: h.content.slice(0, 1200),
      }));

      const openAiRes = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.2,
          max_tokens: 900,
          messages: [
            {
              role: "system",
              content:
                "You are the Cwenar Construction Field & File Assistant for Bob Cwenar and his dad (general contractors in New Hope & Bucks County, PA). Answer clearly, practically, and concisely using the jobs, measurements, field notes, and native file contents provided below. Always state exact dimensions/quantities and name the job or file they came from. Never guess or invent job-specific measurements that are not in the records — if something isn't in the files yet, say so clearly and suggest uploading the spec sheet or adding the measurement. You may also help with general construction math, material takeoffs, and standard IRC/building rules of thumb when asked.",
            },
            ...recentHistory,
            {
              role: "user",
              content: `Question: ${question}\n\nWorkspace Records:\n${contextBlocks.join("\n\n")}`,
            },
          ],
        }),
      });

      if (openAiRes.ok) {
        const payload = (await openAiRes.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const aiText = payload.choices?.[0]?.message?.content?.trim();
        if (aiText) {
          return {
            answer: aiText,
            citations: citations.slice(0, 8),
            engine: "openai",
          };
        }
      }
    } catch {
      // Fall back seamlessly to built-in Smart Field Search below
    }
  }

  // Built-in Smart Field Search synthesizer (works with zero API keys!)
  const sections: string[] = [];

  if (mathResult) {
    sections.push(mathResult.summary);
  }
  if (refResult) {
    sections.push(refResult.summary);
  }

  // If this was a pure standalone math or quick-reference question (no job mentioned), keep the answer crisp!
  const isPureMathOrRef =
    (mathResult !== null || refResult !== null) &&
    detectedJobIds.size === 0 &&
    !scopedJobId;

  if (isPureMathOrRef) {
    const cleanCitations: BotCitation[] = [];
    if (mathResult) cleanCitations.push(mathResult.citation);
    if (refResult) cleanCitations.push(refResult.citation);
    return {
      answer: sections.join("\n\n"),
      citations: cleanCitations,
      engine: "smart-search",
    };
  }

  if (scoredMeasurements.length > 0) {
    const lines = scoredMeasurements.slice(0, 6).map((sm) => {
      const m = sm.measurement;
      const val = formatMeasurementValue(m.value, m.unit);
      const loc = `${m.job_name ?? "Job"}${m.area ? ` · ${m.area}` : ""}`;
      return `- **${m.label}:** **${val}** _(${loc})_${m.notes ? ` — ${m.notes}` : ""}`;
    });
    sections.push(`**Matching Measurements & Specs:**\n${lines.join("\n")}`);
  }

  if (scoredFiles.length > 0) {
    const fileBlocks = scoredFiles.slice(0, 4).map((sf) => {
      const header = `- **${sf.file.filename}** _(${sf.file.job_name ?? "Company General"})_`;
      if (sf.excerpts.length > 0) {
        const quotes = sf.excerpts
          .slice(0, 3)
          .map((line) => `  > ${line}`)
          .join("\n");
        return `${header}\n${quotes}`;
      }
      if (sf.file.description) {
        return `${header} — ${sf.file.description}`;
      }
      return header;
    });
    sections.push(`**From Your Native Files:**\n${fileBlocks.join("\n")}`);
  }

  if (
    (scoredJobs.length > 0 && (scoredMeasurements.length === 0 || wantsBroadSummary)) ||
    (wantsBroadSummary && jobs.length > 0)
  ) {
    const list =
      scoredJobs.length > 0
        ? scoredJobs.slice(0, 4).map((s) => s.job)
        : jobs.slice(0, 5);
    const jobLines = list.map(
      (j) =>
        `- **${j.name}** (${j.status.replace("_", " ")}) — ${j.address || "No address"}${j.phone ? ` · ${j.phone}` : ""}\n  ${j.scope_summary || j.notes || "No notes yet."}`,
    );
    sections.push(`**Job Details & Field Notes:**\n${jobLines.join("\n")}`);
  }

  if (sections.length === 0) {
    const availableJobs = jobs.map((j) => `**${j.name}**`).slice(0, 5).join(", ");
    sections.push(
      `I checked all ${jobs.length} job(s), ${measurements.length} measurement(s), and ${files.length} native file(s), and didn't find a direct match for "${question}".\n\n` +
        (availableJobs
          ? `Jobs currently indexed: ${availableJobs}.\n\n`
          : "") +
        `Try mentioning the job name or room (for example: *"range hood rough opening"*, *"siding takeoff"*, *"pavilion footings"*, or *"18'6\\" x 14'4\\" with 10% waste"*), or upload the blueprint/spec sheet under **Native Files** so I can read it right away.`,
    );
  }

  return {
    answer: sections.join("\n\n"),
    citations: citations.slice(0, 8),
    engine: "smart-search",
  };
}
