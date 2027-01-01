import { jsonHeaders, requireApiKey } from '@/lib/api-auth';
import { methodology } from '@/lib/data';

export async function GET(req: Request) {
  const denied = requireApiKey(req);
  if (denied) return denied;
  return Response.json(methodology, { headers: jsonHeaders });
}
