import {useRef,useState} from 'react';

const skills = ['Java','Python','HTML','CSS','SQL','JavaScript','TypeScript','React','Node.js','C','C++','C#','Spring Boot','Git','Linux','AWS','Azure','Docker','Excel','Power BI','Data analysis','Figma','Communication','Teamwork','Project management'];
function YearPicker({label,value,onSelect}) {
  const dialog=useRef(null);
  const [start,setStart]=useState(0);
  function open() {
    setStart(Number(value || new Date().getFullYear())-7);
    dialog.current.showModal();
  }
  function choose(year) {
    onSelect(String(year));
    dialog.current.close();
  }
  return <div className="year-picker">
    <button type="button" aria-haspopup="dialog" onClick={open}>
      <svg width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/>
      </svg>
      {label} · {value || 'Select'}
    </button>
    <dialog ref={dialog} aria-label={label}>
      <h3>{label}</h3>
      <div className="year-bar">
        <button type="button" aria-label="Previous 12 years" disabled={start<=1012} onClick={()=>setStart(start-12)}>‹</button>
        <strong aria-live="polite">{start} – {start+11}</strong>
        <button type="button" aria-label="Next 12 years" disabled={start>=9976} onClick={()=>setStart(start+12)}>›</button>
      </div>
      <div className="year-grid">
        {Array.from({length:12},(_,i)=>start+i).map(year=><button type="button" key={year}
          aria-pressed={String(year)===value} onClick={()=>choose(year)}>{year}</button>)}
      </div>
      <div className="year-bar">
        <button type="button" onClick={()=>choose('')}>Clear</button>
        <button type="button" onClick={()=>dialog.current.close()}>Cancel</button>
      </div>
    </dialog>
  </div>;
}
const labels = {Experience:'Company', Education:'Education', Projects:'Project', Certifications:'Certification'};
const inputs = {
  Experience:['Company name'],
  Education:['University','Branch','Stream','Percentage'],
  Projects:['Project name','Skills used in the project','Project duration'],
  Certifications:['Certification name','Certification type','Date of issue']
};

export function invalidRange(row) {
  return !row.status && row.from && row.to && row.from > row.to;
}

function describe(section, row) {
  const span = row.status==='N/A' ? 'N/A' : invalidRange(row) ? '' :
    [row.from, row.status || row.to].filter(Boolean).join(' – ');
  const value = key => row[key]?.trim();
  switch (section) {
    case 'Education': return [value('level'),value('University'),[value('Branch'),value('Stream')].filter(Boolean).join(' · '),
      row.Percentage && row.Percentage>=0 && row.Percentage<=100 && 'Percentage: '+row.Percentage+'%',span];
    case 'Experience': return [value('Company name'),span];
    case 'Projects': return [value('Project name'),value('Skills used in the project') && 'Skills used: '+value('Skills used in the project'),value('Project duration'),value('Project description')];
    case 'Certifications': return [value('Certification name'),value('Certification type'),row['Date of issue'] && 'Issued: '+row['Date of issue']];
  }
}

export function resumeDetails(draft, rows) {
  const result = {Skills:[...(draft.selected || []),draft.Skills?.trim()].filter(Boolean).join(', ')};
  for (const section of Object.keys(labels)) {
    const entries = rows[section].map(row=>describe(section,row).filter(Boolean).join('\n'));
    if (section==='Experience') {
      if (draft.level && draft.level!=='Experienced') entries.splice(0,entries.length,draft.level);
      else if (draft.years && draft.years>=0) entries.unshift('Years of experience: '+draft.years);
    }
    result[section]=[...entries,draft[section]?.trim()].filter(Boolean).join('\n\n');
  }
  return result;
}

function Duration({row,update,course}) {
  const ongoing = course ? 'Currently pursuing' : 'Currently employed';
  return <>
    <label>{course?'Course duration':'Employment duration'}
      <select value={row.status || ''} onChange={e=>update('status',e.target.value)}>
        <option value="">Date range</option><option>{ongoing}</option><option>N/A</option>
      </select>
    </label>
    {row.status!=='N/A' && <div className="resume-location">
      {['from','to'].map(key=>{
        if (key==='to' && row.status) return null;
        const label=key==='from'?'From':'To';
        return course ? <YearPicker key={key} label={label+' year'} value={row[key] || ''} onSelect={year=>update(key,year)}/> :
          <label key={key}>{label} date<input type="date" value={row[key] || ''} onChange={e=>update(key,e.target.value)}/></label>;
      })}
    </div>}
    {invalidRange(row) && <p role="alert">End must be on or after the start.</p>}
  </>;
}

export function Details({section,rows,setRows,draft,setDraft}) {
  const selected=draft.selected || [];
  if (section==='Skills') return <fieldset className="degree">
    <legend>Skills</legend>
    <div className="skill-options">{skills.map(skill=><label key={skill}>
      <input type="checkbox" checked={selected.includes(skill)} onChange={e=>setDraft({...draft,
        selected:e.target.checked?[...selected,skill]:selected.filter(item=>item!==skill)})}/>{skill}
    </label>)}</div>
  </fieldset>;
  const label=labels[section];
  if (!label) return null;
  const list=rows[section];
  const replace=next=>setRows({...rows,[section]:next});
  const work=section==='Experience';
  const show=!work || !draft.level || draft.level==='Experienced';
  return <>
    {work && <>
      <label>Experience level<select value={draft.level || 'Experienced'} onChange={e=>setDraft({...draft,level:e.target.value})}>
        <option>Experienced</option><option>Fresher</option><option>N/A</option>
      </select></label>
      {show && <label>Years of experience<input type="number" min="0" step="any" value={draft.years || ''}
        onChange={e=>setDraft({...draft,years:e.target.value})}/></label>}
      {show && draft.years<0 && <p role="alert">Enter zero or more years.</p>}
    </>}
    {show && list.map((row,index)=>{
      const update=(key,value)=>replace(list.map((item,n)=>n===index?{...item,[key]:value}:item));
      return <fieldset className="degree" key={index}>
        <legend>{label}</legend>
        {section==='Education' && <>
          <label>Education level
            <select value={row.level || ''} onChange={e=>update('level',e.target.value)}>
              <option value="">Select level (optional)</option>
              <option>Schooling</option><option>Intermediate</option><option>University</option><option>Postgraduate</option>
            </select>
          </label>
          <p className="hint">Use School name for your school, college or university. Leave any fields that do not apply blank.</p>
        </>}
        {inputs[section].map(field=><label key={field}>{field==='University'?'School name':field}
          <input {...(field==='Percentage'?{type:'number',min:0,max:100,step:'any'}:{type:field==='Date of issue'?'date':'text'})}
            value={row[field] || ''} onChange={e=>update(field,e.target.value)}/>
        </label>)}
        {section==='Projects' && <>
          <label htmlFor={'project-description-'+index}>Project description</label>
          <textarea id={'project-description-'+index} rows={3} value={row['Project description'] || ''} onChange={e=>update('Project description',e.target.value)}/>
        </>}
        {(row.Percentage<0 || row.Percentage>100) && <p role="alert">Enter a percentage from 0 to 100.</p>}
        {(work || section==='Education') && <Duration row={row} update={update} course={!work}/>}
        {list.length>1 && <button type="button" aria-label={'Remove '+label.toLowerCase()+' '+(index+1)}
          onClick={()=>replace(list.filter((_,n)=>n!==index))}>Remove {label.toLowerCase()}</button>}
      </fieldset>;
    })}
    {show && <button type="button" onClick={()=>replace([...list,{}])}>+ Add {label.toLowerCase()}</button>}
  </>;
}
