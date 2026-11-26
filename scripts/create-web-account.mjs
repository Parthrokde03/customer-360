import {randomBytes,scryptSync} from 'node:crypto';
import {mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import postgres from 'postgres';
const [address,name]=process.argv.slice(2);
const email=address?.trim().toLowerCase();
if(!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name?.trim()) throw Error('Supply an email address and display name.');
if(!process.env.DATABASE_URL) throw Error('DATABASE_URL is required.');
const db=postgres(process.env.DATABASE_URL,{max:1});
const password=randomBytes(24).toString('base64url'), salt=randomBytes(16).toString('hex');
mkdirSync('.sites-runtime',{recursive:true});
const path='.sites-runtime/account-'+randomBytes(8).toString('hex')+'.json';
writeFileSync(path,JSON.stringify({email,password},null,2),{flag:'wx',mode:0o600});
try {
 await db`insert into web_accounts(email,name,salt,hash) values(${email},${name.trim()},${salt},${scryptSync(password,salt,32).toString('hex')})`;
 console.log('Account created. Private sign-in file: '+path);
} catch(error){unlinkSync(path);throw error;} finally{await db.end();}
