import type { RecordItem } from '../db/schema';

/** Meeting tracker stages for a discussion point, in order. */
export const STAGES = ['To Be Discussed', 'Raised in Meeting', 'Customer Response Recorded', 'Action Required', 'Completed'] as const;
export type Stage = typeof STAGES[number];
/** Stages that need the customer's response or the decision recorded first. */
export const NEEDS_OUTCOME: ReadonlySet<string> = new Set(['Customer Response Recorded', 'Action Required', 'Completed']);
export function stageToStatus(stage: string) {
  return stage === 'Completed' ? 'Closed' : NEEDS_OUTCOME.has(stage) ? 'Discussed' : 'Open';
}
/** Stage of a point, derived from its status for points saved before stages existed. */
export function discussionStage(d: RecordItem, hasAction = false): Stage {
  if (STAGES.includes(d.stage as Stage) && stageToStatus(String(d.stage)) === (d.status || 'Open')) return d.stage as Stage;
  if (d.status === 'Closed') return 'Completed';
  if (d.status === 'Discussed') return hasAction ? 'Action Required' : 'Customer Response Recorded';
  return 'To Be Discussed';
}

export type Deadline = 'met' | 'missed' | 'pending';
/** Green = closed on time, red = overdue, delayed or closed late, amber = still open and not yet due. */
export function deadlineState(a: RecordItem, today: string): Deadline {
  const due = String(a.due || '');
  if (a.status === 'Closed') {
    const closed = String(a.closedAt || a.version || '').slice(0, 10);
    return due && closed && closed > due ? 'missed' : 'met';
  }
  if (a.status === 'Cancelled') return 'met';
  if (a.status === 'Delayed' || (due && due < today)) return 'missed';
  return 'pending';
}

const day = (d: unknown) => { const t = Date.parse(String(d) + 'T00:00:00Z'); return Number.isNaN(t) ? String(d) : new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };

export type BriefFacts = {
  customer: string; sentiment: string; stakeholder?: string; owner?: string;
  nextMeeting?: string; lastInteraction?: string;
  met: number; missed: string[]; pending: string[];
  pointsToRaise: string[]; responses: string[];
  concerns: string[]; appreciation: string[]; suggestions: string[]; criticalOpen: string[];
};
/** Non-sensitive facts about one customer, used for the AI prompt and the automatic summary. */
export function briefFacts(rows: RecordItem[], customerId: string, today: string): BriefFacts {
  const mine = rows.filter(r => r.customerId === customerId && !r.sensitive && !r.archived);
  const customer = rows.find(r => r.id === customerId);
  const byDate = (a: RecordItem, b: RecordItem) => String(b.date || '').localeCompare(String(a.date || ''));
  const feedback = mine.filter(r => r.kind === 'feedback').sort(byDate);
  const actions = mine.filter(r => r.kind === 'action');
  const points = mine.filter(r => r.kind === 'discussion');
  const next = mine.filter(r => r.kind === 'meeting' && r.status !== 'Cancelled' && r.status !== 'Completed' && String(r.date || '') >= today).sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  const dueText = (a: RecordItem) => `${a.title}${a.due ? ` (due ${day(a.due)}${a.owner ? `, ${a.owner}` : ''})` : ''}`;
  return {
    customer: String(customer?.title || 'This customer'),
    sentiment: String(feedback[0]?.sentiment || customer?.sentiment || 'Neutral'),
    stakeholder: customer?.stakeholder ? String(customer.stakeholder) : undefined,
    owner: customer?.owner ? String(customer.owner) : undefined,
    nextMeeting: next ? `${next.title} on ${day(next.date)}` : undefined,
    lastInteraction: feedback[0]?.date ? day(feedback[0].date) : undefined,
    met: actions.filter(a => deadlineState(a, today) === 'met' && a.status === 'Closed').length,
    missed: actions.filter(a => deadlineState(a, today) === 'missed' && a.status !== 'Closed').map(dueText),
    pending: actions.filter(a => deadlineState(a, today) === 'pending').map(dueText),
    pointsToRaise: points.filter(d => (d.status || 'Open') === 'Open').map(d => d.title),
    responses: points.filter(d => d.status && d.status !== 'Open').slice(0, 5).map(d => `${d.title}: ${[d.customerResponse, d.decision].filter(Boolean).join(' / ')}`),
    concerns: feedback.filter(f => f.concerns || f.sentiment === 'Concerned' || f.sentiment === 'Critical').slice(0, 5).map(f => String(f.concerns || f.title)),
    appreciation: feedback.filter(f => f.appreciation || f.category === 'Appreciation' || f.sentiment === 'Positive').slice(0, 3).map(f => String(f.appreciation || f.title)),
    suggestions: feedback.filter(f => f.suggestions).slice(0, 3).map(f => String(f.suggestions)),
    criticalOpen: mine.filter(r => (r.kind === 'escalation' && !['Resolved', 'Closed'].includes(String(r.status))) || (r.kind === 'feedback' && r.sentiment === 'Critical')).slice(0, 3).map(r => r.title),
  };
}

const list = (items: string[], max = 2) => items.slice(0, max).join('; ') + (items.length > max ? ` and ${items.length - max} more` : '');
/** Plain-language summary written from the facts, used when the AI service is unavailable. */
export function automaticSummary(f: BriefFacts) {
  const parts = [`${f.customer} is currently ${f.sentiment.toLowerCase()}${f.lastInteraction ? `, last engaged on ${f.lastInteraction}` : ''}.`];
  if (f.criticalOpen.length || f.missed.length) parts.push(`Needs attention: ${[f.missed.length ? `${f.missed.length} overdue commitment${f.missed.length === 1 ? '' : 's'} (${list(f.missed)})` : '', f.criticalOpen.length ? `critical issues (${list(f.criticalOpen)})` : ''].filter(Boolean).join(' and ')}.`);
  if (f.concerns.length) parts.push(`Recent concerns: ${list(f.concerns)}.`);
  parts.push(`${f.met} commitment${f.met === 1 ? '' : 's'} delivered${f.pending.length ? `, ${f.pending.length} still in progress` : ''}.`);
  if (f.appreciation.length) parts.push(`They appreciated ${list(f.appreciation, 1)}.`);
  if (f.pointsToRaise.length) parts.push(`Raise in ${f.nextMeeting ? `the ${f.nextMeeting} meeting` : 'the next meeting'}: ${list(f.pointsToRaise, 3)}.`);
  return parts.join(' ');
}
