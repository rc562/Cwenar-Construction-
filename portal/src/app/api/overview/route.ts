import { sql } from "@/lib/db";
import {
  authenticateRequest,
  getViewerLabel,
  jsonResponse,
} from "@/lib/security";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const viewer = await authenticateRequest(request);
  if (viewer instanceof Response) return viewer;

  const [counts] = await sql<{
    job_count: string;
    active_job_count: string;
    file_count: string;
    measurement_count: string;
    sample_count: string;
  }>(`
    select
      (select count(*) from jobs) as job_count,
      (select count(*) from jobs where status = 'active') as active_job_count,
      (select count(*) from native_files where upload_complete = true) as file_count,
      (select count(*) from measurements) as measurement_count,
      (select count(*) from jobs where is_sample = true) +
      (select count(*) from native_files where is_sample = true) as sample_count
  `);

  return jsonResponse({
    viewer: {
      label: getViewerLabel(viewer),
      kind: viewer.kind,
      authMode: viewer.authMode,
      simulated: viewer.simulated,
    },
    aiEnabled: (process.env.OPENAI_API_KEY?.trim() ?? "") !== "",
    stats: {
      jobs: Number(counts?.job_count ?? 0),
      activeJobs: Number(counts?.active_job_count ?? 0),
      files: Number(counts?.file_count ?? 0),
      measurements: Number(counts?.measurement_count ?? 0),
      hasSampleData: Number(counts?.sample_count ?? 0) > 0,
    },
  });
}

export async function DELETE(request: Request) {
  const viewer = await authenticateRequest(request, { mutate: true });
  if (viewer instanceof Response) return viewer;

  await sql("delete from measurements where is_sample = true");
  await sql("delete from native_files where is_sample = true");
  await sql("delete from jobs where is_sample = true");

  return jsonResponse({ cleared: true });
}
