export function Sparkline({
  data,
  width = 96,
  height = 28,
  stroke = 'var(--accent)',
  fill = true,
  className,
}: {
  data: (number | null)[];
  width?: number;
  height?: number;
  stroke?: string;
  fill?: boolean;
  className?: string;
}) {
  const pts = data.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null && Number.isFinite(p.v));
  if (pts.length < 2) {
    return <svg width={width} height={height} className={className} aria-hidden="true" />;
  }
  const values = pts.map((p) => p.v);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const xFor = (i: number) => (i / Math.max(1, data.length - 1)) * (width - 2) + 1;
  const yFor = (v: number) => height - 3 - ((v - min) / span) * (height - 6);
  const line = pts.map((p, k) => `${k === 0 ? 'M' : 'L'}${xFor(p.i).toFixed(1)},${yFor(p.v).toFixed(1)}`).join(' ');
  const area = `${line} L${xFor(pts[pts.length - 1].i).toFixed(1)},${height - 1} L${xFor(pts[0].i).toFixed(1)},${height - 1} Z`;
  const gid = `sg-${Math.abs(hashStr(data.map((d) => (d === null ? 'n' : d.toFixed(2))).join(',')))}`;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden="true">
      {fill && (
        <>
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity="0.22" />
              <stop offset="100%" stopColor={stroke} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill={`url(#${gid})`} />
        </>
      )}
      <path d={line} fill="none" stroke={stroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={xFor(pts[pts.length - 1].i)} cy={yFor(pts[pts.length - 1].v)} r="2" fill={stroke} />
    </svg>
  );
}

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  return h;
}
