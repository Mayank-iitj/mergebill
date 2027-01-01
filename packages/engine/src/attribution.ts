import type { Attribution, AttributionEvidence, AgentId, Confidence } from './types.js';
import type { RawCommit } from './git.js';

interface AgentDef {
  id: AgentId;
  label: string;
  emails: RegExp[];
  botNames: RegExp[];
  trailers: RegExp[];
  signatures: RegExp[];
  branchPrefixes: RegExp[];
  labels: RegExp[];
}

/**
 * Deterministic agent identity registry. Versioned data: update via PR.
 * Evidence is only ever matched against these literal patterns; no models involved.
 */
export const AGENT_REGISTRY: AgentDef[] = [
  {
    id: 'copilot',
    label: 'GitHub Copilot',
    emails: [/copilot@github\.com/i, /\+copilot@users\.noreply\.github\.com/i, /copilot@users\.noreply\.github\.com/i],
    botNames: [/copilot/i, /copilot-swe-agent/i],
    trailers: [/github copilot/i, /\bcopilot\b/i],
    signatures: [/generated (with|by) .*copilot/i, /copilot coding agent/i],
    branchPrefixes: [/^copilot\//i],
    labels: [/^(copilot|ai-generated|copilot-generated)$/i],
  },
  {
    id: 'claude-code',
    label: 'Claude Code',
    emails: [/noreply@anthropic\.com/i, /@anthropic\.com/i],
    botNames: [/^claude$/i, /^claude code$/i, /claude-code/i],
    trailers: [/claude/i],
    signatures: [/generated with .*claude code/i, /claude code/i],
    branchPrefixes: [/^claude\//i],
    labels: [/^claude/i],
  },
  {
    id: 'cursor',
    label: 'Cursor',
    emails: [/@cursor\.(com|sh)/i, /cursoragent@cursor\.com/i],
    botNames: [/cursor/i],
    trailers: [/cursor/i],
    signatures: [/made with .*cursor/i, /generated with .*cursor/i],
    branchPrefixes: [/^cursor\//i],
    labels: [/^cursor$/i],
  },
  {
    id: 'codex',
    label: 'OpenAI Codex',
    emails: [/codex@openai\.com/i],
    botNames: [/^codex$/i, /openai-codex/i, /codex-agent/i],
    trailers: [/openai codex/i, /\bcodex\b/i],
    signatures: [/generated (with|by) .*codex/i],
    branchPrefixes: [/^codex\//i],
    labels: [/^codex$/i],
  },
  {
    id: 'devin',
    label: 'Devin',
    emails: [/@cognition\.ai/i, /devin-ai-integration/i],
    botNames: [/devin/i],
    trailers: [/devin/i],
    signatures: [/generated (with|by) .*devin/i],
    branchPrefixes: [/^devin\//i],
    labels: [/^devin$/i],
  },
  {
    id: 'windsurf',
    label: 'Windsurf',
    emails: [/@codeium\.com/i, /@windsurf\.ai/i],
    botNames: [/windsurf/i, /codeium/i],
    trailers: [/windsurf/i],
    signatures: [/generated (with|by) .*windsurf/i],
    branchPrefixes: [/^windsurf\//i],
    labels: [/^windsurf$/i],
  },
  {
    id: 'aider',
    label: 'Aider',
    emails: [/aider@aider\.chat/i],
    botNames: [/^aider$/i, /aider-ai/i],
    trailers: [/aider/i],
    signatures: [/generated (with|by) .*aider/i, /^aider:/i],
    branchPrefixes: [/^aider\//i],
    labels: [/^aider$/i],
  },
  {
    id: 'openhands',
    label: 'OpenHands',
    emails: [/openhands/i],
    botNames: [/openhands/i],
    trailers: [/openhands/i],
    signatures: [/generated (with|by) .*openhands/i],
    branchPrefixes: [/^openhands\//i],
    labels: [/^openhands$/i],
  },
  {
    id: 'jules',
    label: 'Google Jules',
    emails: [/google-labs-jules/i, /jules@google\.com/i],
    botNames: [/jules/i],
    trailers: [/google-labs-jules/i, /\bjules\b/i],
    signatures: [/generated (with|by) .*jules/i],
    branchPrefixes: [/^jules\//i],
    labels: [/^jules$/i],
  },
  {
    id: 'gemini',
    label: 'Gemini',
    emails: [/gemini-code-assist/i, /@google\.com$/i],
    botNames: [/gemini/i],
    trailers: [/gemini/i],
    signatures: [/generated (with|by) .*gemini/i],
    branchPrefixes: [/^gemini\//i],
    labels: [/^gemini/i],
  },
  {
    id: 'amazon-q',
    label: 'Amazon Q',
    emails: [/amazon-q/i],
    botNames: [/amazon[- ]?q/i],
    trailers: [/amazon[- ]?q/i],
    signatures: [/generated (with|by) .*amazon q/i],
    branchPrefixes: [/^amazon-q\//i],
    labels: [/^amazon-q$/i],
  },
  {
    id: 'cody',
    label: 'Sourcegraph Cody',
    emails: [/cody@sourcegraph\.com/i],
    botNames: [/cody/i],
    trailers: [/sourcegraph cody/i],
    signatures: [/generated (with|by) .*cody/i],
    branchPrefixes: [/^cody\//i],
    labels: [/^cody$/i],
  },
  {
    id: 'tabnine',
    label: 'Tabnine',
    emails: [/tabnine/i],
    botNames: [/tabnine/i],
    trailers: [/tabnine/i],
    signatures: [/generated (with|by) .*tabnine/i],
    branchPrefixes: [/^tabnine\//i],
    labels: [/^tabnine$/i],
  },
];

export const TRAILER_RE = /^([A-Za-z][A-Za-z-]*):\s*(.+)$/;

export interface AttributionInput {
  commits: RawCommit[];
  branch?: string | null;
  labels?: string[];
}

/** Classify a change unit (pull request / merged commit set) deterministically. */
export function attributeUnit(input: AttributionInput): Attribution {
  const evidence: AttributionEvidence[] = [];
  const perAgent = new Map<AgentId, { score: number; evidence: AttributionEvidence[] }>();

  const add = (agent: AgentDef, confidence: Confidence, rule: string, detail: string, score: number) => {
    evidence.push({ rule, detail, confidence });
    const cur = perAgent.get(agent.id) ?? { score: 0, evidence: [] as AttributionEvidence[] };
    cur.score += score;
    cur.evidence.push({ rule, detail, confidence });
    perAgent.set(agent.id, cur);
  };

  // 1. Authorship identity on every commit in the unit.
  for (const c of input.commits) {
    const identity = `${c.authorName} <${c.authorEmail}>`;
    const cIdentity = `${c.committerName} <${c.committerEmail}>`;
    for (const agent of AGENT_REGISTRY) {
      if (agent.emails.some((re) => re.test(c.authorEmail) || re.test(c.committerEmail))) {
        add(agent, 'high', 'author-email', `author identity ${identity}`, 6);
        break;
      }
      if (agent.botNames.some((re) => re.test(c.authorName.trim()) || re.test(c.committerName.trim()))) {
        add(agent, 'high', 'author-name', `author name ${cIdentity}`, 5);
        break;
      }
    }
  }

  // 2. Commit trailers: Co-authored-by / Generated-by / Made-with / AI-Assisted.
  for (const c of input.commits) {
    const message = `${c.subject}\n${c.body}`;
    for (const line of message.split('\n')) {
      const m = TRAILER_RE.exec(line.trim());
      if (!m) continue;
      const key = m[1].toLowerCase();
      if (!['co-authored-by', 'generated-by', 'authored-by', 'made-with', 'ai-assisted'].includes(key)) continue;
      const value = m[2];
      for (const agent of AGENT_REGISTRY) {
        if (agent.trailers.some((re) => re.test(value))) {
          add(agent, 'high', 'commit-trailer', `${m[1]}: ${value.trim().slice(0, 120)}`, 8);
          break;
        }
      }
    }
    // 3. Generator signatures ("Generated with [Claude Code]", "🤖 Generated with Cursor", "aider: ...").
    for (const agent of AGENT_REGISTRY) {
      if (agent.signatures.some((re) => re.test(message))) {
        add(agent, 'high', 'generator-signature', `signature matched in commit message "${c.subject.slice(0, 80)}"`, 7);
        break;
      }
    }
  }

  // 4. Branch prefix parsed from the merge commit.
  if (input.branch) {
    for (const agent of AGENT_REGISTRY) {
      if (agent.branchPrefixes.some((re) => re.test(input.branch as string))) {
        add(agent, 'medium', 'branch-prefix', `merged branch "${input.branch}"`, 3);
        break;
      }
    }
  }

  // 5. Labels supplied by the GitHub integration.
  for (const label of input.labels ?? []) {
    for (const agent of AGENT_REGISTRY) {
      if (agent.labels.some((re) => re.test(label.trim()))) {
        add(agent, 'medium', 'label', `label "${label}"`, 2);
        break;
      }
    }
  }

  if (perAgent.size === 0) {
    return {
      kind: 'human',
      confidence: 'medium',
      agent: null,
      agentLabel: null,
      evidence: [{ rule: 'no-agent-signal', detail: 'no agent identity, trailer, signature, branch prefix or label matched', confidence: 'medium' }],
      humanTouched: false,
    };
  }

  let best: { agent: AgentDef; score: number; evidence: AttributionEvidence[] } | null = null;
  for (const [id, v] of perAgent) {
    const agent = AGENT_REGISTRY.find((a) => a.id === id) as AgentDef;
    if (!best || v.score > best.score) best = { agent, score: v.score, evidence: v.evidence };
  }
  const chosen = best as { agent: AgentDef; score: number; evidence: AttributionEvidence[] };
  const high = chosen.evidence.some((e) => e.confidence === 'high');

  // humanTouched: any non-merge commit author that is not the chosen agent identity.
  const humanTouched = input.commits.some((c) => {
    if (c.parents.length >= 2) return false; // merge commit = integrator, not a code author
    const a = chosen.agent;
    const isAgentIdentity =
      a.emails.some((re) => re.test(c.authorEmail) || re.test(c.committerEmail)) ||
      a.botNames.some((re) => re.test(c.authorName.trim()));
    return !isAgentIdentity;
  });

  return {
    kind: 'agent',
    confidence: high ? 'high' : 'medium',
    agent: chosen.agent.id,
    agentLabel: chosen.agent.label,
    evidence: chosen.evidence,
    humanTouched,
  };
}

/** Parse merge metadata: PR number + source branch. */
export function parseMergeSubject(subject: string): { prNumber: number | null; branch: string | null } {
  let m = /^Merge pull request #(\d+) from ([^/\s]+)\/(\S+)/.exec(subject);
  if (m) return { prNumber: Number(m[1]), branch: m[3] };
  m = /^Merge branch '([^']+)'/.exec(subject);
  if (m) return { prNumber: null, branch: m[1] };
  return { prNumber: null, branch: null };
}
