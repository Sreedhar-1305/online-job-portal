import {useState} from 'react';
import {csrfHeaders} from '../auth/authApi.js';

const fields = ['Full name','Contact','Summary','Skills','Experience','Education','Projects','Certifications','Awards'];
const suggestedWords = {Summary:50, Skills:30, Experience:150, Education:40, Projects:100, Certifications:40, Awards:40};
const sections = {
  Summary:'summary|profile|professional summary|objective',
  Skills:'skills|technical skills|core competencies',
  Experience:'experience|work experience|professional experience|employment history|internships',
  Education:'education|qualifications|academic background',
  Projects:'projects|personal projects|selected projects',
  Certifications:'certifications|certificates'
};
const ignored = new Set('the and for are with this that from will you your our have has can who their into work team experience skills strong must should about job role years all including and also ability looking required using such other responsibilities join requirements able one more than they need knowledge candidate'.split(' '));
function terms(value) {
  return new Set((value.toLowerCase().match(/[\p{L}\d]+(?:[.-][\p{L}\d]+)*(?:\+\+|#)?/gu)||[])
    .filter(t=>(t.length>2 || ['ai','ml','ui','ux','go','c#','qa','hr','bi'].includes(t)) && !ignored.has(t) && !/^\d+$/.test(t)));
}

function Findings({text,job}) {
  const words=terms(text);
  const keywords=[...terms(job)].slice(0,40);
  const found=Object.entries(sections).filter(([,pattern])=>new RegExp('^\\s*(?:'+pattern+')\\s*(?::|$)','im').test(text)).map(([label])=>label);
  const missing=Object.keys(sections).filter(s=>!found.includes(s));
  return <div className="findings">
    <h3>Text check</h3>
    <p>{text.trim().split(/\s+/).length} words. Inspect the text above for broken characters or columns in the wrong order.</p>
    {!/@|\d[\d ()+-]{7,}\d/.test(text) && <p>Check that your email address or phone number appears as readable text.</p>}
    <h3>Section headings</h3>
    <p>Detected: {found.join(', ') || 'None'}</p>
    {missing.length>0 && <p>Not detected: {missing.join(', ')}. Use clear headings on separate lines where relevant.</p>}
    <h3>Job description keywords</h3>
    {keywords.length ? <>
      <p>Matched: {keywords.filter(t=>words.has(t)).join(', ') || 'None'}</p>
      <p>Not found: {keywords.filter(t=>!words.has(t)).join(', ') || 'None'}</p>
      <p>Only include skills you really have. Describe how you used them in a project or role.</p>
    </> : <p>Paste the job description to compare keywords.</p>}
  </div>;
}

export function ResumeTools(){
  const [draft,setDraft]=useState({});
  const [education,setEducation]=useState([{}]);
  const [text,setText]=useState('');
  const [job,setJob]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [mode,setMode]=useState('');
  const location=[draft.City?.trim(),draft.State?.trim()].filter(Boolean).join(', ');
  const degrees=education.map(entry=>[
    entry.University?.trim(),
    [entry.Branch?.trim(),entry.Stream?.trim()].filter(Boolean).join(' · '),
    entry.CGPA?.trim() && 'CGPA: '+entry.CGPA.trim()
  ].filter(Boolean).join('\n'));
  const content={
    ...draft,
    Contact:[draft.Contact?.trim(),location].filter(Boolean).join('\n'),
    Education:[...degrees,draft.Education?.trim()].filter(Boolean).join('\n\n')
  };
  const included=fields.filter(key=>content[key]?.trim());
  const plain=included.map(key=>(fields.indexOf(key)>1?key+'\n':'')+content[key].trim()).join('\n\n');
  async function extract(event){
    const file=event.target.files[0];
    if(!file)return;
    event.target.value='';
    setText('');
    if(file.size>5242880 || file.type!=='application/pdf'){
      setNotice('Select a PDF of 5 MB or less.');return;
    }
    setBusy(true);setNotice('');
    try{
      const response=await fetch('/api/me/profile/resume-text',{method:'POST',headers:{...await csrfHeaders(),'Content-Type':'application/pdf'},body:file});
      if(!response.ok){
        setNotice(response.status===400?'Cannot read this PDF. Try an unlocked text PDF or paste the text.':'Local extraction unavailable. Paste the résumé text instead.');
        return;
      }
      const extracted=(await response.text()).trim();
      setText(extracted);
      setNotice(extracted?'Text extracted locally. Check the reading order below.':'No readable text found. Export a text PDF or paste the text from your original document.');
    }catch{setNotice('Local extraction unavailable. Paste the résumé text instead.');}
    finally{setBusy(false);}
  }
  return <section id="tools" className="panel tools">
    <h2>Résumé studio</h2>
    <p className="hint">Private draft. Export before leaving this page.</p>
    <div className="tool-switch">
      {['Create résumé','ATS checker'].map(label=><button type="button" key={label} aria-expanded={mode===label} onClick={()=>setMode(mode===label?'':label)}>{label}</button>)}
    </div>
    {mode==='Create résumé' && <div className="builder">
      <div>
        <h3>Edit content</h3>
        <p className="hint">Blank fields are omitted. Word counts are suggestions.</p>
        {fields.map((key,i)=><div key={key}>
          {key==='Education' && <>
            {education.map((entry,index)=><fieldset className="degree" key={index}>
              <legend>Education {index+1}</legend>
              {['University','Branch','Stream','CGPA'].map(field=><label key={field}>{field}
                <input value={entry[field]||''} inputMode={field==='CGPA'?'decimal':'text'}
                  onChange={event=>setEducation(education.map((item,n)=>n===index?
                    {...item,[field]:event.target.value}:item))}/>
              </label>)}
              {education.length>1 && <button type="button" aria-label={'Remove education '+(index+1)}
                onClick={()=>setEducation(education.filter((_,n)=>n!==index))}>Remove education</button>}
            </fieldset>)}
            <button type="button" onClick={()=>setEducation([...education,{}])}>
              <span aria-hidden="true">＋</span> Add education
            </button>
          </>}
          <label>{key==='Education'?'Additional education details':key}
            {i<2?<input value={draft[key]||''} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>:
            <textarea rows={key==='Experience'||key==='Projects'?4:2} value={draft[key]||''}
              aria-describedby={'words-'+key} onChange={e=>setDraft({...draft,[key]:e.target.value})}/>}
          </label>
          {suggestedWords[key] && <small className="word-guide" id={'words-'+key}>
            {draft[key]?.match(/\S+/g)?.length || 0} words · Aim for {suggestedWords[key]} or fewer
          </small>}
          {key==='Contact' && <div className="resume-location">
            {['City','State'].map(field=><label key={field}>{field}
              <input value={draft[field]||''} onChange={e=>setDraft({...draft,[field]:e.target.value})}/>
            </label>)}
          </div>}
        </div>)}
      </div>
      <div>
        <h3>Live preview</h3>
        <article className="resume-paper" aria-label="Résumé preview">
          {!plain && <p>Enter your details to preview your résumé.</p>}
          {included.map(key=><div key={key}>
            {fields.indexOf(key)>1 && <h4>{key}</h4>}
            <p className={key==='Full name'?'resume-name':''}>{content[key].trim()}</p>
          </div>)}
        </article>
        <p className="hint">Choose Save as PDF. Disable headers and footers.</p>
        <button disabled={!plain} onClick={()=>window.print()}>Export PDF</button>
      </div>
    </div>}
    {mode==='ATS checker' && <div className="checker">
      <p>Advisory only. Checks readable text, common English headings and the first 40 distinct non-common job terms. Exact words can miss synonyms. No OCR, hiring prediction or applicant score.</p>
      <label>Check a PDF locally (5 MB, first 20 pages)<input type="file" accept="application/pdf" disabled={busy} onChange={extract}/></label>
      {plain && <button disabled={busy} onClick={()=>{setText(plain);setNotice('Using your current draft.');}}>Use résumé draft</button>}
      <p role="status">{busy?'Reading PDF…':notice}</p>
      <label>Résumé text<textarea disabled={busy} value={text} onChange={e=>{setText(e.target.value);setNotice('Using edited text.')}}/></label>
      <label>Job description<textarea value={job} onChange={e=>setJob(e.target.value)}/></label>
      {text.trim() && <Findings text={text} job={job}/>}
    </div>}
  </section>;
}
