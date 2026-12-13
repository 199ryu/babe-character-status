import {access,mkdir,readFile,writeFile,readdir} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {parse} from 'smol-toml';
import {zipFunctions} from '@netlify/zip-it-and-ship-it';

const root=fileURLToPath(new URL('../',import.meta.url));
assert.equal(Number(process.versions.node.split('.')[0]),24,'Use Node.js 24 to build this project');
for(const file of ['netlify.toml','public/index.html','netlify/functions/status.ts','src/status/handle.ts','src/status/parse.ts','src/status/schema.ts','src/status/svg.ts','src/status/artwork.json','src/status/characters.json','src/status/motion.ts','src/status/motion.json','src/status/aura.ts','src/status/aura-video.json'])await access(join(root,file));
const config=parse(await readFile(join(root,'netlify.toml'),'utf8'));
assert.equal(config.build.publish,'public');assert.equal(config.build.command,'npm run build');assert.equal(config.functions.directory,'netlify/functions');assert.equal(config.functions.node_bundler,'esbuild');
const publishEntries=await readdir(join(root,'public'));assert.deepEqual(publishEntries,['index.html'],'Publish only the minimal service notice');
const output=join(root,'.netlify','bundle-check');await mkdir(output,{recursive:true});
const functions=await zipFunctions(join(root,config.functions.directory),output,{
 archiveFormat:'none',basePath:root,repositoryRoot:root,manifest:join(output,'manifest.json'),
 config:{'*':{nodeBundler:config.functions.node_bundler,nodeVersion:'24.x',nodeModuleFormat:'esm'}},
});
assert.equal(functions.length,1);const fn=functions[0];assert.equal(fn.name,'status');assert.equal(fn.runtime,'js');assert.equal(fn.runtimeVersion,'nodejs24.x');assert.equal(fn.buildData?.runtimeAPIVersion,2);
assert.ok(fn.routes?.some(route=>route.pattern==='/v1/*'&&!route.methods?.length),'All methods must reach the v1 handler');
const modulePath=join(fn.path,'netlify','functions','status.mjs');
const compiled=await import(pathToFileURL(modulePath).href+'?build='+Date.now());
assert.equal(compiled.config.path,'/v1/*');assert.ok(!compiled.config.method);
const url='https://example.test/v1/red-r1/status.svg?mode=hero&scenario=daily&stage=0&reality=clear&arousal=30&shame=60&commands=known&phase=normal&loc=local&time=day&outfit=suit&thought=bundle-check';
const response=await compiled.default(new Request(url));assert.equal(response.status,200);assert.equal(response.headers.get('content-type'),'image/svg+xml; charset=utf-8');assert.equal(response.headers.get('cache-control'),'private, no-store');
const body=await response.text();assert.ok(body.includes('bundle-check'));assert.ok(body.includes('data-motion="stage-0"'));assert.ok(body.includes('data:image/png;base64,'));
const head=await compiled.default(new Request(url,{method:'HEAD'}));assert.equal(head.body,null);
const post=await compiled.default(new Request(url,{method:'POST'}));assert.equal(post.status,405);assert.equal(post.headers.get('allow'),'GET, HEAD');
const svgBytes=Buffer.byteLength(body);assert.ok(4*Math.ceil(svgBytes/3)+1024<6_000_000,'Response payload is too large');
assert.ok(body.includes('data-aura-motion="stage-0"'));
const clips=JSON.parse(await readFile(join(root,'src/status/motion.json'),'utf8')).clips;
const motionSvgBytes={};
for(const [stage,theme] of Object.entries({0:'red',1:'red',2:'pink',3:'pink',4:'purple'})){
  const motionUrl=new URL(url);
  motionUrl.searchParams.set('stage',stage);
  motionUrl.searchParams.set('scenario','corruption');
  const response=await compiled.default(new Request(motionUrl));
  assert.equal(response.status,200);
  const body=await response.text();
  assert.ok(body.includes(`data-character="${theme}" data-motion="stage-${stage}"`));
  assert.ok(!body.includes('id="character-sprite"'));
  assert.equal((body.match(/class="motion-frame"/g)||[]).length,72);
  assert.deepEqual(body.match(/data:image\/webp;base64,[^"]+/g),clips[theme]);
  assert.ok(body.includes(`data-aura-motion="stage-${stage}"`));
  assert.equal((body.match(/class="aura-video-frame"/g)||[]).length,120);
  motionSvgBytes[stage]=Buffer.byteLength(body);
  assert.ok(4*Math.ceil(motionSvgBytes[stage]/3)+1024<6_000_000,`Stage ${stage} payload is too large`);
}
const report={function:fn.name,bundler:fn.bundler,runtime:fn.runtimeVersion,runtimeAPIVersion:fn.buildData.runtimeAPIVersion,routes:fn.routes,bundledModuleGet:200,bundledModuleHeadEmpty:true,bundledModulePost:405,svgBytes,motionSvgBytes,motionFrames:72,publishFiles:publishEntries,boundary:'Official local function bundle and imported compiled user module; not Lambda/Netlify deployment.'};
await writeFile(join(output,'checks.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
