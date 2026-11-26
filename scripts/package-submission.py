"""Create a source-only local submission archive; never includes runtime state."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import hashlib, json, shutil, os
root=Path(__file__).resolve().parent.parent
out=root/'outputs'/'submission';out.mkdir(parents=True,exist_ok=True)
folders={'app','components','db','drizzle','drizzle-postgres','hooks','lib','mobile','public','scripts','tests','vendor','worker'}
root_files={'.gitignore','.npmrc','ARCHITECTURE.md','README.md','SUBMISSION.md','cloudflare-env.d.ts','components.json','drizzle.config.ts','drizzle.postgres.config.ts','vercel.json','.vercelignore','CLIENT-ACCEPTANCE.md','eslint.config.mjs','next.config.ts','package.json','package-lock.json','postcss.config.mjs','tsconfig.json','vite.config.ts'}
exclude={'node_modules','dist','android','ios','.expo','.git','.wrangler','.sites-runtime','.next','.vinext','outputs','__pycache__','.gradle','.native-cache'}
files=[]
for folder in folders:
 for directory,dirs,names in os.walk(root/folder):
  dirs[:]=[name for name in dirs if name not in exclude]
  for name in names:
   path=Path(directory)/name
   if name.startswith(('.env','.dev.vars')) or path.suffix in {'.pem','.key','.keystore','.jks','.tsbuildinfo','.log','.pyc'}:continue
   if name=='expo-env.d.ts':continue
   files.append(path)
files.extend(root/name for name in root_files if (root/name).exists())
archive=out/'Customer-360-Source.zip'
with ZipFile(archive,'w',ZIP_DEFLATED,strict_timestamps=False) as z:
 for path in sorted(files):z.write(path,'customer-360/'+path.relative_to(root).as_posix())
 z.writestr('customer-360/.openai/hosting.json',json.dumps({'d1':'DB','r2':'BUCKET'},indent=2))
with ZipFile(archive) as z:
 assert z.testzip() is None
 assert all(not any(part in exclude for part in Path(n).parts) for n in z.namelist())
shutil.copy2(root/'CLIENT-ACCEPTANCE.md',out/'Reviewer-Guide.md')
apk=root/'mobile/android/app/build/outputs/apk/release/app-release.apk'
artifacts=[archive,out/'Reviewer-Guide.md']
if apk.exists():
 target=out/'Customer-360-Android.apk';shutil.copy2(apk,target);artifacts.append(target)
manifest={p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in artifacts}
(out/'SHA256.json').write_text(json.dumps(manifest,indent=2))
print(json.dumps(manifest,indent=2))
