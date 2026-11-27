import { z } from 'zod';
/** User-facing validation failure; the API returns its message as a 400. */
export class ValidationError extends Error { name = 'ValidationError'; }
export const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v, 'Enter a valid calendar date.');
const text = z.string().max(10000);
const optionalText = text.optional();
export const kindSchema = z.enum(['customer','feedback','action','meeting','escalation','discussion']);
export const recordSchema = z.object({
  title: z.string().trim().min(1).max(4000), customerId: z.string().max(100).optional(),
  owner: z.string().max(200).optional(), ownerEmail: z.string().email().optional(),
  date: date.optional(), due: z.preprocess(value => value === '' ? undefined : value, date.optional()), status: z.string().max(40).optional(),
  sentiment: z.enum(['Positive','Neutral','Concerned','Critical']).optional(),
  priority: z.enum(['Low','Medium','High','Critical']).optional(),
  confirmationRequired: z.boolean().optional(), confirmed: z.boolean().optional(), closure: optionalText,
  sensitive: z.boolean().optional(), allowedEmails: z.array(z.string().email().transform(v=>v.toLowerCase())).max(100).optional(),
  description: optionalText, summary: optionalText, function: z.string().max(100).optional(), location: optionalText,
  feedbackId: z.string().max(100).optional(), meetingId: z.string().max(100).optional(),
  participants: z.array(z.string().max(200)).max(100).optional(),
  appreciation: optionalText, concerns: optionalText, suggestions: optionalText, expectations: optionalText,
  immediateAction: optionalText, improvementTheme: z.string().max(200).optional(), appreciationTheme: z.string().max(200).optional(), concernTheme: z.string().max(200).optional(),
  requiresAction:z.boolean().optional(), actionOwnerEmail:z.union([z.string().email(),z.literal('')]).optional(), actionDue:z.union([date,z.literal('')]).optional(), actionDescription:optionalText,
  customerRepresentative:z.string().trim().max(200).optional(),
  customerResponse:optionalText, actionOwnerName:z.string().trim().max(200).optional(), raisedBy:z.string().trim().max(200).optional(), decision:optionalText,
  stakeholderTitle:optionalText, stakeholderFunction:optionalText, stakeholderLocation:optionalText, stakeholderCriticality:z.enum(['low','medium','high','executive']).optional(), stakeholderLeaders:z.array(z.string().max(200)).max(100).optional(),
  additionalStakeholders:z.array(z.object({id:z.string().max(100).optional(),name:z.string().trim().min(1).max(200),title:z.string().max(200),criticality:z.enum(['low','medium','high','executive']),function:optionalText,location:optionalText,leaders:z.array(z.string().max(200)).max(100).optional()}).passthrough()).max(100).optional(),
  attachments: z.array(z.object({id:z.string().uuid(),name:z.string().max(255),type:z.string().max(100),size:z.number().max(5*1024*1024)})).max(10).optional(),
}).passthrough();
export function validateRecord(kind: string, value: unknown) {
  const data = recordSchema.parse(value);
  // Authoritative envelope fields are never accepted from callers.
  for (const key of ['id','kind','workspace','createdBy','createdAt','updatedAt','version','relatedRecords']) delete data[key];
  if (kind !== 'customer' && !data.customerId) throw new ValidationError('Select a customer.');
  if (kind === 'action') {
    if (!data.owner?.trim() || !data.ownerEmail) throw new ValidationError('Select an authorized action owner.');
    z.enum(['Open','In Progress','Delayed','Closed']).parse(data.status);
  }
  if (kind === 'meeting') { date.parse(data.date); z.enum(['Scheduled','Completed','Cancelled','Rescheduled']).parse(data.status); }
  if (kind === 'feedback' || kind === 'escalation') date.parse(data.date);
  if(kind==='feedback'&&data.requiresAction){date.parse(data.actionDue);if(!data.actionOwnerName&&!data.actionOwnerEmail)throw new ValidationError('Enter the action owner.');if(!data.actionDescription?.trim())throw new ValidationError('Describe the required action.');}
  if (kind === 'discussion') {
    // The meeting-tracker stage is authoritative for the status when supplied.
    if (data.stage !== undefined && data.stage !== '') { const stage = z.enum(['To Be Discussed','Raised in Meeting','Customer Response Recorded','Action Required','Completed']).parse(data.stage); data.status = stage === 'Completed' ? 'Closed' : stage === 'To Be Discussed' || stage === 'Raised in Meeting' ? 'Open' : 'Discussed'; /* mirrors stageToStatus in lib/brief.ts */ } else delete data.stage;
    date.parse(data.date); z.enum(['Open','Discussed','Closed']).parse(data.status);
    if (data.actionOwnerEmail || data.actionOwnerName) { if (!data.actionDue) throw new ValidationError('Set an expected closure date for the follow-up action.'); date.parse(data.actionDue); }
    if (data.status !== 'Open' && !data.customerResponse?.trim() && !data.decision?.trim()) throw new ValidationError('Record the customer response or decision before marking this point discussed.');
  }
  if (kind === 'escalation') z.enum(['Open','Under Review','In Progress','Resolved','Closed']).parse(data.status);
  return data;
}
