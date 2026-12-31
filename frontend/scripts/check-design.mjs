import {preview} from 'vite';
import {chromium} from 'playwright';
import axe from 'axe-core';
import {mkdir} from 'node:fs/promises';
const server=await preview({preview:{host:'127.0.0.1',port:4400,strictPort:true}});
const browser=await chromium.launch({channel:'chrome'});
try {
 await mkdir('.shots',{recursive:true});
 for (const width of [1366,1024,768,600,390,375,320]) {
  const page=await browser.newPage({viewport:{width,height:800},deviceScaleFactor:.65});
  page.on('pageerror',console.error);
  for(const path of ['login','register','jobs','','missing']) {
   await page.goto('http://127.0.0.1:4400/'+path);
   await page.waitForSelector('h1',{timeout:6000});
   await page.evaluate(()=>document.fonts.ready);
   await page.evaluate(() => Promise.all(document.getAnimations().filter(a => a.effect.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))));
   await page.addScriptTag({content:axe.source});
   const report=await page.evaluate(async()=>({overflow:document.documentElement.scrollWidth>innerWidth,issues:(await window.axe.run()).violations.map(v=>[v.id,v.nodes.map(n=>n.target).join()])}));
   console.log(width,path,report);
   if(report.overflow || report.issues.length) process.exitCode=1;
   await page.screenshot({path:'.shots/'+path+width+'.png'});
   if(path==='jobs'){
    await page.fill('[name=q]',' designer ');
    await page.click('button[type=submit]');
    await page.waitForURL('**/jobs?q=designer',{timeout:3000});
   }
  }
 }
} finally {await browser.close();await server.close()}



