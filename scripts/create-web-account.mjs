import {randomBytes,scryptSync} from 'node:crypto';
const V2={N:131072,r:8,p:1,maxmem:256*1024*1024};
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import postgres from 'postgres';
const args=process.argv.slice(2);const admin=args.includes('--admin');const [address,name]=args.filter(a=>a!=='--admin');
const email=address?.trim().toLowerCase();
if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name?.trim()) throw Error('Usage: node scripts/create-web-account.mjs <email> "<display name>" [--admin]. Without --admin, an administrator must invite the account from Administration.');
if(!process.env.DATABASE_URL) throw Error('DATABASE_URL is required.');
const db=postgres(process.env.DATABASE_URL,{max:1});
const password=randomBytes(24).toString('base64url'), salt=randomBytes(16).toString('hex');
mkdirSync('.sites-runtime',{recursive:true});
const path='.sites-runtime/account-'+randomBytes(8).toString('hex')+'.json';
writeFileSync(path,JSON.stringify({email,password},null,2),{flag:'wx',mode:0o600});
try {
 await db.begin(async tx=>{
  await tx`insert into web_accounts(email,name,salt,hash) values(${email},${name.trim()},${salt},${'s2$'+scryptSync(password,salt,32,V2).toString('hex')})`;
  // --admin starts a new workspace administered by this account.
  if(admin) await tx`insert into workspace_members(email,workspace,name,role,functions,customers,active) values(${email},${email},${name.trim()},'admin','[]','[]',true) on conflict do nothing`;
 });
 console.log('Account created. Private sign-in file: '+path);
} catch(error){unlinkSync(path);throw error;} finally{await db.end();}
