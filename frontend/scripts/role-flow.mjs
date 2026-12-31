import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {applicationStatuses} from '../src/applications/applicationsApi.js';

export async function testRoles(browser,password){
 const baseURL='http://127.0.0.1:4411';
 const errors=[];
 const pages=[];
 const button=(p,name)=>p.getByRole('button',{name,exact:true}).click();
 const link=(p,name)=>p.getByRole('link',{name,exact:true}).click();
 const see=(p,text)=>p.getByText(text,{exact:true}).first().waitFor();
 const fill=(p,name,value)=>p.locator('[name="'+name+'"]').fill(value);
 const select=(p,name,value)=>p.locator('[name="'+name+'"]').selectOption(value);
 async function open(width=1280){
   const p=await browser.newPage({baseURL,viewport:{width,height:850}});
   pages.push(p);
   p.setDefaultTimeout(9000);
   p.on('pageerror',e=>errors.push(e.message));
   p.on('response',r=>{if(r.status()>=500) errors.push(r.url())});
   return p;
 }
 async function login(p,user){
   await fill(p,'email',user+'@example.com');
   await fill(p,'password',password);
   await button(p,'Sign in');
 }
 async function account(user,role,width){
   const p=await open(width);
   await p.goto('/register');
   await fill(p,'email',user+'@example.com');
   await fill(p,'password',password);
   await select(p,'role',role);
   await fill(p,'confirmPassword','different');
   await button(p,'Create account');
   assert.equal(await p.locator('[name=confirmPassword]').evaluate(el=>el.validationMessage),'Passwords do not match.');
   await fill(p,'confirmPassword',password);
   await button(p,'Create account');
   await see(p,'Account created. Sign in to continue.');
   await login(p,user);
   await p.waitForURL(role==='EMPLOYER'? '**/employer':'**/job-seeker');
   return p;
 }
 async function profile(p,name){
   const field=p.locator('.panel').first().locator('input').first();
   await field.fill(name);
   await p.locator('.panel').first().locator('textarea').first().fill('Example profile');
   await button(p,'Save profile');
   await see(p,'Profile saved.');
   await p.reload();

   await field.waitFor();
   assert.equal(await field.inputValue(),name);
   assert.equal(await p.locator('.panel').first().locator('textarea').first().inputValue(),'Example profile');
 }
 async function download(p,name,pdf){
   const [file]=await Promise.all([p.waitForEvent('download'),link(p,name)]);
   assert((await readFile(await file.path())).equals(pdf),'Downloaded PDF differs');
 }
 async function checkLayouts(p,role){
   const size=p.viewportSize();
   for(const width of [320,390,768,1024,1440]){
     await p.setViewportSize({width,height:800});
     await checkWidth(p);
     if(width===390) await p.screenshot({path:'.shots/'+role+'-phone.png',fullPage:true});
   }
   await p.setViewportSize(size);
 }
 async function checkWidth(p){
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Overflow on '+p.url());
 }
 try{
   const admin=await open();
   await admin.goto('/admin');
   await admin.waitForURL('**/login');
   assert.equal(await admin.getByText('Sign in with Google').count(),0);
   await see(admin,'Admin sign in');
   await button(admin,'Show password');
   assert.equal(await admin.locator('[name=password]').getAttribute('type'),'text');
   await button(admin,'Hide password');
   await login(admin,'admin');
   await see(admin,'Administrator Portal');
   await admin.reload();
   await see(admin,'Administrator Portal');
   await checkLayouts(admin,'admin');
   await link(admin,'View listings');
   await link(admin,'My portal');
   await see(admin,'Administrator Portal');
   console.log('PASS admin provisioning, protected redirect, login, session, navigation');

   const e=await account('company','EMPLOYER',1024);
   const s=await account('applicant','JOB_SEEKER',375);
   const guest=await open();
   await guest.goto('/register');
   await fill(guest,'email','company@example.com');
   await fill(guest,'password',password);
   await fill(guest,'confirmPassword',password);
   await button(guest,'Create account');
   await see(guest,'An account already exists for this email.');
   await profile(s,'Casey Test');
   await profile(s,'Casey Updated');
   console.log('PASS registration, duplicate prevention, sign-in, mobile profile creation and editing');

   async function draft(){
     await button(e,'Create job post');
     await fill(e,'title','Test Engineer');
     await fill(e,'location','Remote');
     await select(e,'employmentType','FULL_TIME');
     await fill(e,'description','Maintain automated tests.');
     await fill(e,'compensation','₹8–12 LPA');
     await button(e,'Save draft');
   }
   await draft();
   await see(e,'Save your company profile before creating a job.');
   await button(e,'Cancel');
   await profile(e,'Example Works');
   await draft();
   await see(e,'Draft created.');
   await guest.goto('/jobs');
   await see(guest,'No open jobs yet');
   await button(e,'Edit');
   await fill(e,'title','Quality Engineer');
   await button(e,'Save changes');
   await see(e,'Job updated.');
   await button(e,'Publish');
   await see(e,'Job published.');
   console.log('PASS company prerequisite, cancellation, profile persistence, draft privacy, editing, publishing');
   await guest.reload();
   await see(guest,'Quality Engineer');
   await button(guest,'Grid');
   await button(guest,'Preview Quality Engineer');
   await see(guest,'Maintain automated tests.');
   await guest.keyboard.press('Escape');
   await button(guest,'List');
   await fill(guest,'q','nonexistent');
   await see(guest,'No matching jobs');
   await button(guest,'Remove q filter: nonexistent');
   await see(guest,'Quality Engineer');
   await fill(guest,'q',' Quality ');
   await fill(guest,'location','Remote');
   await select(guest,'employmentType','CONTRACT');
   await button(guest,'Search jobs');
   await see(guest,'No matching jobs');
   await select(guest,'employmentType','FULL_TIME');
   await button(guest,'Search jobs');
   await guest.getByText('Quality Engineer').click();
   await see(guest,'Maintain automated tests.');
   const job=guest.url();
   await link(guest,'Back to jobs');
   assert.equal(new URL(guest.url()).searchParams.get('q'),'Quality');
   await guest.goto(job);
   await link(guest,'Sign in to apply');
   await login(guest,'applicant');
   await guest.waitForURL(job);
   await link(guest,'Upload a résumé');
   console.log('PASS job filters, details, return navigation, sign-in to apply, missing résumé prompt');

   const pdf=await admin.pdf();
   async function upload(buffer){
     await s.locator('#resumes input[type=file]').setInputFiles({name:'sample.pdf',mimeType:'application/pdf',buffer});
     await button(s,'Upload résumé');
   }
   await upload(Buffer.alloc(5242881));
   await see(s,'Choose a PDF that is 5 MB or smaller.');
   await upload(Buffer.from('invalid'));
   await see(s,'Choose a valid PDF that is 5 MB or smaller.');
   await upload(pdf);
   await see(s,'Résumé uploaded.');
   await download(s,'sample.pdf',pdf);
   await s.goto(job);
   await button(s,'Submit application');
   await link(s,'View my applications');
   await see(s,'Submitted');
   await see(s,'₹8–12 LPA');
   await checkLayouts(s,'seeker');
   await link(s,'Applications');
   await s.waitForURL('**/job-seeker#applications');
   await guest.goto(job);
   await button(guest,'Submit application');
   await see(guest,'This job is closed or you already applied. Check My applications.');
   console.log('PASS PDF validation, upload, exact download, application, history, duplicate prevention');

   await e.screenshot({path:'.shots/employer.png',fullPage:true});
   await s.setViewportSize({width:1280,height:900});
   await s.screenshot({path:'.shots/seeker.png',fullPage:true});
   await e.setViewportSize({width:375,height:812});
   await button(e,'View applications');
   await see(e,'applicant@example.com');
   await download(e,'Download submitted résumé',pdf);
   await checkLayouts(e,'employer');
   await link(e,'Job posts');
   await e.waitForURL('**/employer#posts');
   for(const status of ['UNDER_REVIEW','SHORTLISTED','REJECTED','HIRED']){
     await e.getByLabel('Application status').selectOption(status);
     await button(e,'Save status');
     await e.locator('.job-management-row p').filter({hasText:applicationStatuses[status]+' ·'}).first().waitFor();
     await s.reload();
     await see(s,applicationStatuses[status]);
     console.log('PASS employer and applicant status',status);
   }
   await button(e,'Hide applications');
   await button(e,'Close job');
   await see(e,'Job closed.');
   await s.goto('/jobs');
   await see(s,'No open jobs yet');
   await s.goto(job);
   await see(s,'This job is no longer open.');
   console.log('PASS close and remove from public listings');
   await e.setViewportSize({width:1280,height:850});
   for(let i=0;i<21;i++){
     await button(e,'Create job post');
     await fill(e,'title','Opening '+i);
     await fill(e,'location','Remote');
     await select(e,'employmentType',i%2?'INTERNSHIP':'PART_TIME');
     await fill(e,'description','Pagination example');
     await button(e,'Save draft');
     await see(e,'Draft created.');
     await button(e,'Publish');
     await see(e,'Job published.');
   }
   await s.goto('/jobs');
   await see(s,'Next');
   assert.equal(await s.locator('.job-list li').count(),20);
   await checkLayouts(s,'listings');
   await button(s,'Next');
   await s.locator('nav[aria-label="Search results pages"] button:enabled').filter({hasText:'Previous'}).waitFor();
   assert.equal(await s.locator('.job-list li').count(),1);
   await button(s,'Previous');
   await s.locator('nav[aria-label="Search results pages"] button:enabled').filter({hasText:'Next'}).waitFor();
   await see(s,'Next');
   assert.equal(await s.locator('.job-list li').count(),20);
   console.log('PASS 21 listings and both pagination directions');
   for(const [p,own] of [[s,'job-seeker'],[e,'employer'],[admin,'admin']]){
     for(const role of ['admin','employer','job-seeker']){
       if(role===own) continue;
       await p.goto('/'+role);
       await see(p,'Access denied');
       await link(p,'Go to your portal');
       await p.waitForURL('**/'+own);
     }
     await button(p,'Sign out');
     await p.waitForURL('**/login');
     await p.goto('/'+own);
     await p.waitForURL('**/login');
     console.log('PASS role boundaries and logout',own);
   }
   assert.deepEqual(errors,[]);
 } catch(error){
   for(const p of pages) console.log(p.url(),(await p.locator('body').innerText()).slice(-480));
   throw error;
 }
}










