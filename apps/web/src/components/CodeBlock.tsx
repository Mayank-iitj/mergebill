export function CodeBlock({ children, title }: { children: string; title?: string }) {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-[#0e1014] text-[#e6e9ef]">
      {title ? (
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
          <span className="font-mono text-[11px] text-white/50">{title}</span>
        </div>
      ) : null}
      <pre className="overflow-x-auto p-4 font-mono text-[12px] leading-relaxed">{children}</pre>
    </div>
  );
}
