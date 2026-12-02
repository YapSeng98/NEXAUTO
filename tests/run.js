// Runs the browser test suite in three parts, one after another, each in a fresh
// process, then adds them up. One process holding all ~800 simulated windows runs
// out of memory; three each hold a third. Same checks, same report.
const {spawnSync}=require('child_process');const path=require('path');const fs=require('fs');
const PARTS=Number(process.env.PARTS||3);let pass=0,fail=0,total=0,broken=false;const all=[];
for(let k=1;k<=PARTS;k++){
  const r=spawnSync(process.execPath,['--max-old-space-size=6144',path.join(__dirname,'suite.js')],
    {env:Object.assign({},process.env,{SHARD:k+'/'+PARTS}),encoding:'utf8',maxBuffer:256*1024*1024});
  process.stdout.write(r.stdout||'');
  const m=(r.stdout||'').match(/SHARD \d+\/\d+: (\d+) passed, (\d+) failed, (\d+) checks/);
  if(!m){broken=true;console.error(`\nPart ${k} of ${PARTS} did not finish:\n`+(r.stderr||'').split('\n').slice(0,12).join('\n'));continue;}
  pass+=+m[1];fail+=+m[2];total+=+m[3];
  const f=path.join(__dirname,`results-${k}.json`);if(fs.existsSync(f)){all.push(...JSON.parse(fs.readFileSync(f,'utf8')));fs.unlinkSync(f);}
}
fs.writeFileSync(path.join(__dirname,'results.json'),JSON.stringify(all,null,1));
console.log(`\nTOTAL: ${pass} passed, ${fail} failed, ${total} checks${broken?' (a part did not finish)':''}`);
process.exitCode=(fail||broken)?1:0;
