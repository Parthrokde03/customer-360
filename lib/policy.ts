import type { RecordItem } from '../db/schema';
/** User-facing validation failure; the API returns its message as a 400. */
export class ValidationError extends Error { name = 'ValidationError'; }

export type Role = 'admin' | 'ceo' | 'function_head' | 'relationship_owner' | 'action_owner';
export type Membership = { email: string; name: string; role: Role; functions: string[]; customers: string[]; active: boolean };
export const privileged = (m: Membership) => m.role === 'admin' || m.role === 'ceo';
export function canRead(m: Membership, r: RecordItem, customer?: RecordItem) {
  if (!m.active) return false;
  if (customer?.sensitive && customer.createdBy !== m.email && !(Array.isArray(customer.allowedEmails) && customer.allowedEmails.includes(m.email))) return false;
  if (r.sensitive && r.createdBy !== m.email && !(Array.isArray(r.allowedEmails) && r.allowedEmails.includes(m.email))) return false;
  if (privileged(m)) return true;
  const c = r.kind === 'customer' ? r : customer;
  if (m.role === 'function_head') return !!c && (m.functions.includes(c.function || '') || m.customers.includes(c.id));
  if (m.role === 'relationship_owner') return !!c && (c.ownerEmail === m.email || m.customers.includes(c.id));
  return r.kind === 'action' && r.ownerEmail === m.email;
}
export function canWrite(m: Membership, r: RecordItem, customer?: RecordItem) {
  return canRead(m, r, customer) && (m.role !== 'action_owner' || r.kind === 'action');
}
export function validateActionChange(before: RecordItem | undefined, after: RecordItem, member: Membership) {
  if (before?.confirmationRequired && !after.confirmationRequired) throw new ValidationError('Required customer confirmation cannot be removed.');
  if (after.status === 'Closed' && (!after.closure?.trim() || (after.confirmationRequired && !after.confirmed))) throw new ValidationError('Closure notes and required customer confirmation are required.');
  if (member.role === 'action_owner') {
    if (!before) throw new ValidationError('Only leadership or relationship managers may assign actions.');
    // Allowlist: everything except progress, closure, confirmation and evidence must stay exactly as assigned.
    const editable = new Set(['status', 'progressNotes', 'closure', 'confirmed', 'attachments', 'id', 'kind', 'version', 'createdAt', 'createdBy', 'updatedBy', 'updatedAt']);
    const blank = (v: unknown) => v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && v.length === 0);
    const norm = (v: unknown) => blank(v) ? null : JSON.stringify(v);
    const b = before as Record<string, unknown>, a = after as Record<string, unknown>;
    for (const field of new Set([...Object.keys(b), ...Object.keys(a)])) {
      if (!editable.has(field) && norm(b[field]) !== norm(a[field])) throw new ValidationError('Action owners may update progress, evidence and closure only.');
    }
    if (before.status === 'Closed' && after.status !== 'Closed') throw new ValidationError('A manager must reopen a closed action.');
  }
}
