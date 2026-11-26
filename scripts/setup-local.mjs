import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const config=JSON.parse(readFileSync('dist/server/wrangler.json','utf8'));
config.main=resolve('dist/server/index.js');delete config.assets;
config.d1_databases=config.d1_databases.map(d=>({...d,migrations_dir:resolve('drizzle')}));
mkdirSync('.sites-runtime',{recursive:true});writeFileSync('.sites-runtime/setup-worker.json',JSON.stringify(config));
const args=['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1'];
const shared=['--local','--persist-to',process.env.CUSTOMER360_STATE||'.wrangler/state','--config','.sites-runtime/setup-worker.json'];
const check=spawnSync(process.execPath,[...args,'execute','DB',...shared,'--command',"SELECT name FROM sqlite_master WHERE type='table'",'--json'],{encoding:'utf8'});
if(check.status!==0){process.stderr.write(check.stderr);process.exit(check.status||1);}
const tables=JSON.parse(check.stdout).flatMap(r=>r.results).map(r=>r.name);
if(tables.includes('records')){
 const required=['audit','customers','stakeholders','meetings','feedback','actions','notifications','workspace_members','workspace_invites','user_preferences','secure_files','device_sessions','delivery_outbox','workspace_jobs','domain_links'];
 const missing=required.filter(t=>!tables.includes(t));
 if(missing.length)throw Error(`Existing database is missing: ${missing.join(', ')}. Apply only the pending migrations; setup will not replay SQL over existing data.`);
 console.log('Existing local database is ready; no migrations replayed.');
}else{
 const result=spawnSync(process.execPath,[...args,'migrations','apply','DB',...shared],{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
 console.log('Fresh local database initialized.');
}
