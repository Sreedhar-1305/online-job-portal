import { randomBytes } from 'node:crypto';

const base = 'http://localhost:5173';
const password = process.env.PORTAL_DEMO_PASSWORD || randomBytes(18).toString('base64url');
if (password.length < 12 || Buffer.byteLength(password) > 72) throw Error('Invalid demo password length');

class Client {
  cookie = '';
  async request(path, method='GET', data, allow=[]) {
    const headers = {};
    if (method !== 'GET') {
      const {headerName,token} = await this.request('/api/auth/csrf');
      headers[headerName] = token;
    }
    if (this.cookie) headers.Cookie = this.cookie;
    let body = data;
    if (data && !(data instanceof FormData) && !(data instanceof URLSearchParams)) {
      headers['Content-Type']='application/json';
      body=JSON.stringify(data);
    }
    const response=await fetch(base+path,{method,headers,body,signal:AbortSignal.timeout(10000)});
    const cookie=response.headers.getSetCookie().find(c=>c.startsWith('JOB_PORTAL_SESSION='));
    if (cookie) this.cookie=cookie.split(';')[0];
    if (allow.includes(response.status)) return response.status;
    if (!response.ok) throw Error(method+' '+path+' returned HTTP '+response.status);
    if (response.headers.get('content-type')?.includes('application/json')) return response.json();
  }
}

async function provision(email,name,details,role='EMPLOYER'){
  const client=new Client();
  const credentials=new URLSearchParams({email,password});
  if (await client.request('/api/auth/login','POST',credentials,[401])===401){
    await client.request('/api/auth/register','POST',new URLSearchParams({email,password,role}));
    await client.request('/api/auth/login','POST',credentials);
  }
  if ((await client.request('/api/auth/session')).role!==role) throw Error('Unexpected demo role');
  const path=role==='EMPLOYER'?'/api/employer/company':'/api/me/profile';
  if (!(await client.request(path)).name) await client.request(path,'PUT',{name,details});
  return client;
}

async function post(client,draft,publish=true){
  const path='/api/employer/jobs';
  let job=(await client.request(path)).find(j=>j.title===draft.title);
  if (!job) job=await client.request(path,'POST',draft);
  if (publish && job.status==='DRAFT') job=await client.request(path+'/'+job.id+'/publish','POST');
  return job;
}

async function latest(){
  const companies=['Nimbus Grove','Pixel Orchard','Bluefin Metrics','Cedarline Systems',
    'Maple Circuit','Orbit Meadow','Coral Stack','Birch Studio',
    'Juniper Freight','Lantern Learning','Sunweave Energy','Mango Ledger'];
  const additions=[
    [8,'Logistics Coordinator','FULL_TIME','Kolkata','₹5–8 LPA','Plan dispatch routes and resolve delivery delays with warehouse teams.'],
    [9,'Curriculum Editor','CONTRACT','Remote','₹6–9 LPA','Edit maths lessons and check practice exercises for middle school learners.'],
    [10,'Solar Installation Technician','FULL_TIME','Jaipur','₹4–7 LPA','Survey rooftops and document panel installations with a field crew.'],
    [11,'Finance Intern','INTERNSHIP','Mumbai','₹19,000/month','Reconcile invoices in Excel and prepare weekly expense reports.'],
    [8,'Warehouse Operations Intern','INTERNSHIP','Nagpur','₹15,000/month','Track stock movements and investigate inventory discrepancies.'],
    [9,'English Tutor','PART_TIME','Remote','₹24,000/month','Lead small evening conversation groups and give learners written feedback.'],
    [10,'Environmental Analyst','CONTRACT','Chennai','₹8–12 LPA','Compare energy usage across sites and prepare monthly emissions reports.'],
    [11,'Customer Success Associate','FULL_TIME','Indore','₹5–7 LPA','Guide small businesses through account setup and answer billing questions.'],
    [8,'Supply Chain Analyst','FULL_TIME','Bengaluru','₹9–13 LPA','Use SQL to identify shipping bottlenecks and forecast weekly demand.'],
    [9,'Instructional Design Intern','INTERNSHIP','Remote','₹21,000/month','Turn lesson plans into accessible quizzes and test them with teachers.'],
    [10,'Community Outreach Coordinator','PART_TIME','Lucknow','₹26,000/month','Organize weekend workshops on rooftop solar and gather attendee feedback.'],
    [11,'Payroll Specialist','CONTRACT','Pune','₹6–10 LPA','Review timesheets and reconcile monthly payroll for client teams.'],
    [8,'Fleet Service Planner','PART_TIME','Coimbatore','₹23,000/month','Schedule vehicle inspections and track spare parts orders.'],
    [9,'React Accessibility Engineer','FULL_TIME','Remote','₹14–20 LPA','Improve keyboard navigation and screen reader support in React classrooms.'],
    [11,'Product Marketing Manager','FULL_TIME','Hyderabad','₹13–19 LPA','Plan product launches and interview customers about their accounting workflows.'],
    [10,'Solar Data Intern','INTERNSHIP','Jaipur','₹18,000/month','Use Python to flag missing inverter readings and chart daily solar output.']
  ];
  const roles=[
    [0,'Cloud Support Associate','FULL_TIME','Pune','₹4–6 LPA','Chennai','₹5–8 LPA','Investigate cloud incidents and maintain monitoring dashboards.'],
    [1,'Content Writer','PART_TIME','Remote','₹18,000/month','Pune','₹22,000/month','Write weekly product tutorials and interview designers.'],
    [2,'Data Analyst Intern','INTERNSHIP','Mumbai','₹22,000/month','Remote','₹25,000/month','Use SQL and Python to analyze retail trends.'],
    [3,'Android Developer','CONTRACT','Chennai','₹9–13 LPA','Hyderabad','₹12–16 LPA','Build Kotlin screens and offline sync for field teams.'],
    [0,'DevOps Engineer','FULL_TIME','Hyderabad','₹12–18 LPA','Noida','₹15–20 LPA','Manage Kubernetes deployments and automate releases.'],
    [1,'Visual Designer','PART_TIME','Kochi','₹25,000/month','Mumbai','₹28,000/month','Create campaign illustrations and brand templates in Figma.'],
    [2,'Machine Learning Engineer','FULL_TIME','Bengaluru','₹16–24 LPA','Gurugram','₹18–28 LPA','Build Python forecasting pipelines and monitor accuracy.'],
    [3,'QA Automation Intern','INTERNSHIP','Pune','₹18,000/month','Bengaluru','₹20,000/month','Write Playwright tests and reproduce customer issues.'],
    [0,'Java Backend Developer','FULL_TIME','Hyderabad','₹8–14 LPA','Kochi','₹10–17 LPA','Develop Spring Boot APIs and optimize SQL queries.'],
    [2,'Python Developer','CONTRACT','Remote','₹10–15 LPA','Ahmedabad','₹12–18 LPA','Build FastAPI endpoints for analytics dashboards.'],
    [1,'UI/UX Designer','FULL_TIME','Bengaluru','₹7–12 LPA','Remote','₹8–14 LPA','Prototype mobile onboarding and run usability studies.'],
    [3,'React Frontend Developer','FULL_TIME','Remote','₹8–13 LPA','Pune','₹11–16 LPA','Build responsive React and TypeScript interfaces.']
  ];
  const existing=[];
  for(let page=0;;page++){
    const result=await new Client().request('/api/jobs?page='+page);
    existing.push(...result.jobs);
    if(!result.hasNext) break;
  }
  const clients=new Map();
  const openings=[0,1].flatMap(batch=>roles.map(([index,title,type,city,pay,otherCity,otherPay,summary])=>
    [index+4*batch,title,type,batch?otherCity:city,batch?otherPay:pay,summary]));
  for(const [owner,title,employmentType,location,compensation,summary] of [...openings,...additions]){
      const name=companies[owner];
      const displayTitle=owner>=8 ? title+' (Demo)' : title;
      if(existing.some(j=>j.company===name && j.title===displayTitle)) continue;
      if(!clients.has(owner)) clients.set(owner,await provision('latest-'+owner+'@example.test',name,'Fictional demo employer.'));
      const job=await post(clients.get(owner),{title:displayTitle,employmentType,location,
        compensation,description:summary+'\n\nDemo listing for testing only.'});
      console.log(job.title,job.location,job.compensation);
  }
}

async function seed(){
  const {chromium}=await import('playwright');
  const browser=await chromium.launch({channel:'chrome'});
  try {
    if(!process.env.PORTAL_DEMO_PASSWORD) console.log('Demo password:',password);
    const north=await provision('northstar-employer@example.test','Northstar Labs','Demo software company.');
    const harbor=await provision('harbor-employer@example.test','Harbor Works','Demo product design studio.');
    const jobs=[];
    for(const [owner,title,location,employmentType,description,compensation] of [
      [north,'Java Backend Engineer','Remote','FULL_TIME','Build Spring Boot APIs and work with MySQL.','₹9–14 LPA'],
      [north,'Data Analyst','Bengaluru','FULL_TIME','Write SQL queries and build dashboards.','₹6–9 LPA'],
      [north,'Platform Engineering Intern','Pune','INTERNSHIP','Improve deployment tooling and monitoring.','₹18,000/month'],
      [harbor,'Product Designer','Remote','CONTRACT','Design accessible customer journeys.','₹8–12 LPA'],
      [harbor,'UX Research Assistant','Mumbai','PART_TIME','Plan interviews and summarize research.','₹24,000/month']
    ]) jobs.push(await post(owner,{title,location,employmentType,description,compensation},jobs.length!==2));
    const page=await browser.newPage();
    for(const [email,name,details,targets] of [
      ['maya-seeker@example.test','Maya Rao','Java and React developer.',[[0,'SHORTLISTED']]],
      ['jordan-seeker@example.test','Jordan Lee','Product designer and researcher.',[[3,'UNDER_REVIEW'],[4,'REJECTED']]],
      ['sam-seeker@example.test','Sam Rivera','Data analyst working with SQL and dashboards.',[[1,'SUBMITTED']]]
    ]){
      const client=await provision(email,name,details,'JOB_SEEKER');
      let resume=(await client.request('/api/resumes')).find(r=>r.fileName==='demo-resume.pdf');
      if(!resume){
        await page.setContent('<h1>'+name+'</h1><p>'+details+'</p>');
        const form=new FormData();
        form.append('file',new Blob([await page.pdf()],{type:'application/pdf'}),'demo-resume.pdf');
        resume=await client.request('/api/resumes','POST',form);
      }
      for(const [index,status] of targets){
        const jobId=jobs[index].id;
        const application=(await client.request('/api/applications')).find(a=>a.jobId===jobId)
          || await client.request('/api/applications','POST',{jobId,resumeId:resume.id});
        if(['PENDING','JOB_UNAVAILABLE'].includes(application.status)) throw Error('Application unconfirmed');
        if(application.status==='SUBMITTED' && status!=='SUBMITTED')
          await (index<3?north:harbor).request('/api/employer/applications/'+application.id,'PATCH',{status});
      }
    }
    if(jobs[4].status==='PUBLISHED') await harbor.request('/api/employer/jobs/'+jobs[4].id+'/close','POST');
    console.log('Demo data ready: 2 employers, 3 job seekers, 5 jobs, 3 PDFs, and 4 applications.');
  } finally { await browser.close(); }
}

if(process.argv.includes('--latest')) await latest();
else await seed();
