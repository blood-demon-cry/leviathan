export const dynamic = 'force-dynamic';

/** Jam server, patokan bersama untuk Room Music. */
export function GET() {
  return Response.json({ t: Date.now() }, { headers: { 'Cache-Control': 'no-store' } });
}
