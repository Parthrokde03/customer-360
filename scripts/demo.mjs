import {spawnSync,spawn} from 'node:child_process';
for(const args of [['scripts/run-framework.mjs','build'],['scripts/setup-local.mjs']]){
 const result=spawnSync(process.execPath,args,{stdio:'inherit'});if(result.status!==0)process.exit(result.status||1);
}
console.log('Local reviewer demo: http://127.0.0.1:5175/ — use Sign in.');
const worker=spawn(process.execPath,['scripts/local-worker.mjs'],{stdio:'inherit'});
process.on('SIGINT',()=>worker.kill('SIGINT'));process.on('SIGTERM',()=>worker.kill('SIGTERM'));
worker.on('exit',code=>process.exit(code||0));
