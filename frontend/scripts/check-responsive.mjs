import { build } from 'vite';
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

// Run from frontend/. Serve every page and API response from memory.
const result = await build({logLevel:'error', build:{write:false,minify:false,rollupOptions:{external:['@splinetool/runtime']}}});
const files = new Map(result.output.map(f=>['/'+f.fileName,f.code ?? f.source]));
const browser = await chromium.launch({channel:'chrome',args:['--disable-background-networking']});
const page = await browser.newPage({offline:true,serviceWorkers:'block'});
page.setDefaultTimeout(30000);
let role;
const jobs = ['React Developer','Senior Accessibility Engineer for Mobile Applications'].map((title,id)=>({
  id:String(id), title, company:'Example Design Studio', location:'Remote', employmentType:'FULL_TIME',
  compensation:'₹10–15 LPA', status:'PUBLISHED', description:'Synthetic description.'
}));
const responses = {
  '/api/jobs':{jobs,hasNext:false}, '/api/jobs/0':jobs[0], '/api/employer/jobs':jobs,
  '/api/employer/company':{name:'Example Design Studio',details:''},
  '/api/me/profile':{name:'Sample',details:''},
  '/api/me/profile/portfolio':{education:'',experience:'',skills:'',certifications:'',awards:'',picture:''},
  '/api/resumes':[{id:'1',fileName:'Sample'.repeat(12)+'.pdf',uploadedAt:0}],
  '/api/applications':[{id:'1',jobTitle:jobs[1].title,status:'SUBMITTED'}]
};
await page.route('**/*',route=>{
  const url=new URL(route.request().url());
  if(url.origin!=='http://portal.invalid') return route.abort();
  const path=url.pathname;
  if(path==='/api/auth/session')return route.fulfill(role?{json:{role}}:{status:401});
  if(path==='/api/auth/google')return route.fulfill({body:''});
  if(path.startsWith('/api/'))return route.fulfill({json:responses[path] ?? []});
  const key=route.request().isNavigationRequest()?'/index.html':path;
  const type=key.endsWith('.html')?'text/html':key.endsWith('.js')?'text/javascript':key.endsWith('.css')?'text/css':'font/woff2';
  return route.fulfill({body:files.get(key),contentType:type});
});
const errors=[];
page.on('pageerror',e=>errors.push(e.message));
async function check(label){
  await page.evaluate(()=>document.fonts.ready);
  const failures=await page.evaluate(()=>{
    const bad=[];
    if(document.documentElement.scrollWidth>innerWidth)bad.push('page overflow');
    for(const el of document.querySelectorAll('a,button,input,textarea,select')){
      const r=el.getBoundingClientRect();
      if(!r.width)continue;
      if(r.left < -1 || r.right>innerWidth+1)bad.push(el.tagName+' outside');
      if(el.matches('button') && el.scrollWidth>el.clientWidth+2)bad.push(el.innerText+' clipped');
    }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches && document.getAnimations().length)bad.push('motion');
    return bad;
  });
  if(failures.length)errors.push([page.viewportSize(),label,...new Set(failures)]);
}
try {
 for(const [width,height] of [[320,568],[360,800],[568,320],[812,375],[820,1180],[912,1368],[1024,768],[1536,864],[1920,1080]]){
  await page.setViewportSize({width,height});
  await page.emulateMedia({reducedMotion:width%3?'reduce':'no-preference'});
  for(const [path,user,ready] of [['/login',null,'#root form'],['/register',null,'[name=confirmPassword]'],['/jobs',null,'.listing'],['/job-seeker','JOB_SEEKER','.career textarea'],['/employer','EMPLOYER','.job-management-row']]){
    role=user;
    await page.goto('http://portal.invalid'+path,{waitUntil:'domcontentloaded'});
    await page.waitForSelector(ready);
    await check(path);
    if(path==='/jobs'){
      await page.getByRole('button',{name:'Grid'}).click();
      await check('grid');
      await page.locator('.preview').first().click();
      await page.waitForSelector('dialog a');
      await check('preview');
      await page.keyboard.press('Escape');
    }
    if(path==='/job-seeker'){
      await page.getByRole('button',{name:'Create résumé'}).click();
      await page.locator('.builder input').first().fill('Example'.repeat(14));
      const builder=page.locator('.builder');
      await builder.getByLabel('Summary',{exact:true}).fill('Sample '.repeat(55));
      assert.match(await builder.locator('#words-Summary').innerText(),/55 words/);
      await builder.getByLabel('City',{exact:true}).fill('Pune');
      await builder.getByLabel('State',{exact:true}).fill('Maharashtra');
      await builder.getByLabel('University',{exact:true}).fill('Example University');
      await builder.getByRole('button',{name:'Add education'}).click();
      const second=builder.getByRole('group',{name:'Education 2'});
      for (const [name,value] of Object.entries({University:'Sample Institute',Branch:'Engineering',Stream:'Computing',CGPA:'8.75'})){
        await second.getByLabel(name).fill(value);
      }
      await check('builder');
      const paper=page.locator('.resume-paper');
      const content=await paper.innerText();
      assert.ok(content.includes('Sample '.repeat(54).trim()));
      for(const expected of ['Pune, Maharashtra','Example University','Sample Institute','Engineering','Computing','CGPA: 8.75']){
        assert.ok(content.includes(expected));
      }
      assert.equal(await builder.getByLabel(/street|postal|pin code/i).count(),0);
      if(width===1024){
        await page.emulateMedia({media:'print'});
        assert.equal(await paper.innerText(),content);
        assert.ok((await page.pdf({format:'A4'})).length>1000);
        await page.emulateMedia({media:'screen'});
      }
      await page.getByRole('button',{name:'ATS checker'}).click();
      await page.getByRole('button',{name:'Use résumé draft'}).click();
      assert.match(await page.getByRole('textbox',{name:'Résumé text',exact:true}).inputValue(),/CGPA: 8.75/);
      await page.getByRole('button',{name:'Create résumé'}).click();
      await page.getByRole('button',{name:'Remove education 2'}).click();
      assert.match(await paper.innerText(),/Example University/);
      assert.doesNotMatch(await paper.innerText(),/Sample Institute/);
    }
  }
  console.log(width,height,'checked');
 }
 assert.deepEqual(errors,[]);
 console.log('PASS: all viewport checks');
} finally {await browser.close()}
process.exit(0);
