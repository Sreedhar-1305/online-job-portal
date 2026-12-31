// Run after building the frontend and the four service JARs. No live databases.

import {spawn,spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {preview} from 'vite';
import {chromium} from 'playwright';
import config from '../vite.config.js';
import {testRoles} from './role-flow.mjs';

const javaHome=process.env.JAVA_HOME || spawnSync('java',['-XshowSettings:properties','-version'],{encoding:'utf8'}).stderr.match(/java\.home = (.+)/)?.[1].trim();
if (!javaHome) throw Error('Set JAVA_HOME to the installed JDK');
const dir=await mkdtemp(join(tmpdir(),'portal-test-'));
const password=randomUUID();
const origin=n=>'http://127.0.0.1:1808'+n;
const services=[];
let server,browser;
try {
 const token=randomUUID()+randomUUID();
 for (const [i,name] of ['authentication','profile','job','application'].entries()) {
   const jar=resolve('../backend/'+name+'-service/target/'+name+'-service-0.1.0-SNAPSHOT.jar');
   const port=18081+i;
   const child=spawn(join(javaHome,'bin','java'),['-Xmx192m','-jar',jar,'--server.address=127.0.0.1','--server.port='+port,
    '--spring.datasource.url=jdbc:h2:mem:qa'+i+';DB_CLOSE_DELAY=-1','--portal.resumes.directory=./resumes',
    '--logging.level.root=ERROR','--spring.main.banner-mode=off'],{cwd:dir,windowsHide:true,stdio:'inherit',env:{
      PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,TEMP:dir,TMP:dir,
      AUTH_COOKIE_SECURE:'false',AUTH_SERVICE_URL:origin(1),PROFILE_SERVICE_URL:origin(2),
      JOB_SERVICE_URL:origin(3),JOBS_SERVICE_TOKEN:token,
      ...(i===0?{PORTAL_ADMIN_EMAIL:'admin@example.com',PORTAL_ADMIN_PASSWORD:password}:{})
    }});
   services.push(child);
 }
 await Promise.all(services.map(async(child,i)=>{
   for(let n=0;n<150;n++){
     if(child.exitCode!==null) throw Error('Service exited '+i);
     const res=await fetch(origin(i+1)+'/actuator/health').catch(()=>null);
     if(res?.ok && (await res.json()).status==='UP') return;
     await delay(1000);
   }
   throw Error('Service startup timed out '+i);
 }));
 console.log('Four isolated services healthy');
 const proxy=Object.fromEntries(Object.entries(config.preview.proxy).map(([key,value])=>[key,value.replace(':808',':1808')]));
 server=await preview({configFile:false,preview:{host:'127.0.0.1',port:4411,strictPort:true,proxy}});
 browser=await chromium.launch({channel:'chrome'});
 await testRoles(browser,password);
} finally {
 await browser?.close();
 await server?.close();
 await Promise.all(services.map(child=>new Promise(done=>{
   if(child.exitCode!==null || !child.pid) return done();
   child.once('exit',done);
   child.kill();
 })));
 await rm(dir,{recursive:true,force:true,maxRetries:3});
}


