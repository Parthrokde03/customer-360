import postgres from 'postgres';
import {createHash} from 'node:crypto';
let client: ReturnType<typeof postgres>;
export function sql(){return client ??= postgres(process.env.DATABASE_URL!,{max:2,prepare:false,idle_timeout:10,connect_timeout:10});}
export const digest=(value:string)=>createHash('sha256').update(value).digest('hex');
class Statement {
  args:unknown[]=[];
  constructor(readonly source:string){}
  bind(...args:unknown[]){this.args=args;return this;}
  async execute(connection:ReturnType<typeof postgres>,previous=0){
    let index=0;
    const query=this.source.replace(/changes\(\)/g,String(previous)).replace(/\?/g,()=>'$'+(++index));
    const rows=await connection.unsafe(query,this.args as never[]);
    return {results:Array.from(rows),meta:{changes:rows.count}};
  }
  async all(){return this.execute(sql());}
  async first(){return (await this.all()).results[0]??null;}
  async run(){return this.all();}
}
const storage={
  prepare:(query:string)=>new Statement(query),
  batch:(items:Statement[])=>sql().begin(async tx=>{
    const results=[];let previous=0;
    for(const item of items){const result=await item.execute(tx as unknown as ReturnType<typeof postgres>,previous);results.push(result);previous=result.meta.changes;}
    return results;
  })
};
const bucket={
  async put(key:string,bytes:Uint8Array){await sql()`insert into file_contents(key,bytes) values(${key},${Buffer.from(bytes)})`;},
  async delete(key:string){await sql()`delete from file_contents where key=${key}`;},
  async get(key:string){const [row]=await sql()`select bytes from file_contents where key=${key}`;return row?{body:new Uint8Array(row.bytes)}:null;}
};
export const env={...process.env,DB:storage as unknown as D1Database,BUCKET:bucket as unknown as R2Bucket,EMAIL_API_KEY:process.env.EMAIL_API_KEY,EMAIL_FROM:process.env.EMAIL_FROM,EXPO_ACCESS_TOKEN:process.env.EXPO_ACCESS_TOKEN,SMTP_HOST:process.env.SMTP_HOST,SMTP_PORT:process.env.SMTP_PORT,SMTP_USER:process.env.SMTP_USER,SMTP_PASS:process.env.SMTP_PASS,APP_URL:process.env.APP_URL};
