import { jsonHeaders, requireApiKey } from '@/lib/api-auth';
import { getRepo, slugOf } from '@/lib/data';

export async function generateStaticParams() {
  const { repos } = await import('@/lib/data');
  return repos.map((r) => ({ slug: slugOf(r) }));
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const denied = requireApiKey(req);
  if (denied) return denied;
  const { slug } = await params;
  const repo = getRepo(slug);
  if (!repo) {
    return Response.json({ error: 'not_found', message: `No repository '${slug}' in this workspace.` }, { status: 404 });
  }
  return Response.json(repo, { headers: jsonHeaders });
}
