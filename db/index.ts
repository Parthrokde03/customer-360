import { drizzle } from 'drizzle-orm/neon-http';
import { neonConfig } from '@neondatabase/serverless';
import * as schema from './schema';

// Each query is an HTTPS request to Neon. A brief network blip surfaces as "TypeError: fetch failed";
// retry those (they fail before the server answers) with a short backoff instead of failing the page.
neonConfig.fetchFunction = async (input: RequestInfo | URL, init?: RequestInit) => {
  for (let attempt = 0; ; attempt++) {
    try { return await fetch(input, init); }
    catch (e) {
      if (attempt >= 2 || !(e instanceof TypeError)) throw e;
      await new Promise(r => setTimeout(r, 150 * 3 ** attempt));
    }
  }
};

let db: ReturnType<typeof drizzle<typeof schema>> | undefined;
/** One client per server instance instead of one per query. */
export function getDb() {
  if (!process.env.DATABASE_URL) throw new Error('Missing DATABASE_URL');
  return db ??= drizzle(process.env.DATABASE_URL, { schema });
}
