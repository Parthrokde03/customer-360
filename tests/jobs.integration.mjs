import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {admin}=JSON.parse(readFileSync('outputs/roles-fixture.json','utf8'));
const base=process.env.TEST_BASE||'http://127.0.0.1:5176';
assert.equal(base, 'http://127.0.0.1:5176', 'Job fixtures use the isolated local worker');
const headers={connection:'close','oai-authenticated-user-id':admin.id,'oai-authenticated-user-email':admin.email,'content-type':'application/json'};
async function call(path,body,status=200){const r=await fetch(base+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(20000)});const data=await r.json();console.log(path,r.status);assert.equal(r.status,status,JSON.stringify(data));return data;}
const backfill=await call('/api/migrate',{});assert.ok(backfill.migrated>0);
const scheduled=await fetch(base+'/__local-reminders',{method:'POST',headers:{Authorization:'Bearer '+JSON.parse(readFileSync('.sites-runtime/test-reminder-worker.json','utf8')).vars.LOCAL_REMINDER_TOKEN}});assert.equal(scheduled.status,200);await scheduled.text();
const jobs=await call('/api/jobs');assert.ok(jobs.runs[0]?.lastRunAt);assert.equal(jobs.runs[0].lastError,null);
console.log('PASS: relational backfill and browser-independent scheduled reminders.');
