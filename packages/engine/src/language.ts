const EXT_LANG: Record<string, string> = {
  ts: 'typescript', tsx: 'typescript', mts: 'typescript', cts: 'typescript',
  js: 'javascript', jsx: 'javascript', mjs: 'javascript', cjs: 'javascript',
  py: 'python', go: 'go', rs: 'rust', java: 'java', kt: 'kotlin', kts: 'kotlin',
  c: 'c', h: 'c', cc: 'cpp', cpp: 'cpp', hpp: 'cpp', cs: 'csharp', rb: 'ruby',
  php: 'php', swift: 'swift', scala: 'scala', sh: 'shell', bash: 'shell',
  sql: 'sql', json: 'json', yml: 'yaml', yaml: 'yaml', md: 'markdown',
  css: 'css', scss: 'css', html: 'html', vue: 'vue', svelte: 'svelte',
};

export function languageOf(path: string): string {
  const base = path.split('/').pop() ?? path;
  const ext = base.includes('.') ? (base.split('.').pop() as string).toLowerCase() : '';
  return EXT_LANG[ext] ?? (ext || 'other');
}

export const CODE_LANGUAGES = new Set([
  'typescript', 'javascript', 'python', 'go', 'rust', 'java', 'kotlin', 'c', 'cpp',
  'csharp', 'ruby', 'php', 'swift', 'scala', 'vue', 'svelte',
]);

export function isTestFile(path: string): boolean {
  return (
    /(^|\/)(__tests__|tests?|spec|specs|e2e)\//i.test(path) ||
    /\.(test|spec)\.[a-z0-9]+$/i.test(path) ||
    /_test\.(go|py|rb)$/i.test(path) ||
    /^test_.*\.py$/i.test(path.split('/').pop() ?? '')
  );
}

export function isVendorOrGenerated(path: string): boolean {
  return (
    /(^|\/)(node_modules|vendor|dist|build|out|coverage|\.next|generated|__generated__)\//i.test(path) ||
    /\.min\.(js|css)$/i.test(path) ||
    /(\.lock|-lock\.(json|yaml)|\.sum|package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/i.test(path) ||
    /\.snap$/i.test(path) ||
    /\.(png|jpe?g|gif|svg|ico|webp|pdf|zip|gz|tar|wasm|woff2?|ttf|eot|mp4|mov|lock)$/i.test(path)
  );
}

export function isAnalyzableSource(path: string): boolean {
  return CODE_LANGUAGES.has(languageOf(path)) && !isTestFile(path) && !isVendorOrGenerated(path);
}
