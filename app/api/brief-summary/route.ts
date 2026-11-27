import { generateText } from 'ai';
import { z } from 'zod';
import { context, authorizedRecords, checkOrigin, failure, HttpError } from '../../../lib/server-workspace';
import { automaticSummary, briefFacts } from '../../../lib/brief';

export async function POST(req: Request) {
  try {
    checkOrigin(req);
    const ctx = await context();
    const { customerId } = z.object({ customerId: z.string().min(1).max(100) }).parse(await req.json());
    const { visible } = await authorizedRecords(ctx);
    const customer = visible.find(r => r.id === customerId && r.kind === 'customer');
    if (!customer) throw new HttpError(404, 'Customer not found.');
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    // Only records this member can read, and never restricted (sensitive) ones, reach the model.
    const facts = briefFacts(visible, customerId, today);
    const fallback = automaticSummary(facts);
    try {
      const { text } = await generateText({
        model: 'anthropic/claude-sonnet-5-5',
        instructions: 'You prepare a GCC leader for a customer meeting. Write one executive summary paragraph of 4 to 6 sentences in plain business English. Cover the overall relationship and sentiment, notable feedback, pending concerns, commitments delivered versus overdue, and the topics to raise in the upcoming meeting. Use only the facts given; do not invent names, numbers or dates. No headings, bullets or markdown.',
        prompt: JSON.stringify(facts),
        maxOutputTokens: 400,
        timeout: 20000,
      });
      const summary = text.trim();
      if (!summary) throw new Error('empty');
      return Response.json({ summary, source: 'ai' }, { headers: { 'Cache-Control': 'no-store' } });
    } catch (e) {
      console.error('Brief summary AI unavailable', e instanceof Error ? e.message.slice(0, 200) : 'unknown');
      return Response.json({ summary: fallback, source: 'automatic' }, { headers: { 'Cache-Control': 'no-store' } });
    }
  } catch (e) { return failure(e); }
}
