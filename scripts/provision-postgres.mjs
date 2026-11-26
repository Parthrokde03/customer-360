import postgres from 'postgres';
import fs from 'node:fs';
import {randomBytes,scryptSync} from 'node:crypto';
const db=postgres(process.env.DATABASE_URL_UNPOOLED||process.env.DATABASE_URL,{ssl:'require',max:1});
try{
await db.begin(async tx=>{
 await tx`create table if not exists customer360_migrations(name text primary key)`;
 await tx`lock table customer360_migrations in exclusive mode`;
 for(const name of fs.readdirSync('drizzle-postgres').filter(n=>n.endsWith('.sql')).sort()){
 if((await tx`select name from customer360_migrations where name=${name}`).length)continue;
 await tx.unsafe(fs.readFileSync('drizzle-postgres/'+name,'utf8'));
 await tx`insert into customer360_migrations values(${name})`;
 }
 const file='.sites-runtime/production-login.json';
 if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify({email:'reviewer@customer360.local',password:randomBytes(24).toString('base64url')},null,2),{mode:0o600,flag:'wx'});
 const {email,password}=JSON.parse(fs.readFileSync(file));const salt=randomBytes(16).toString('hex');
 await tx`insert into web_accounts values(${email},'GCC Reviewer',${salt},${scryptSync(password,salt,32).toString('hex')}) on conflict do nothing`;
});
console.log('Production schema initialized');
}finally{await db.end();}
