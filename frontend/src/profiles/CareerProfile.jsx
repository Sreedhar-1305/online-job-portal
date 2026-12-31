import { useEffect, useRef, useState } from 'react';
import { csrfHeaders } from '../auth/authApi.js';
import './profile.css';
import { Certificates } from './Certificates.jsx';

const base = '/api/me/profile';
const portfolio = base + '/portfolio';
const fields = {
  name: ['Display name', 'Use the name you want employers to see.'],
  picture: ['Profile picture', 'JPG or PNG up to 2 MB and 12 MP. Maximum 4096 pixels per side. Saved as a square.'],
  details: ['Professional summary', 'Introduce your expertise and the role you want next.'],
  skills: ['Skills', 'Separate skills with commas or new lines.'],
  experience: ['Experience', 'Include your role, company, dates and a key achievement.'],
  education: ['Education', 'Add your degree, institution and graduation year.'],
  certifications: ['Certifications', 'Include the credential, issuer and year.'],
  awards: ['Awards', 'Describe the recognition and what you achieved.'],
};
const sections = Object.keys(fields).slice(2);

function Editor({field, value, onSave, close}) {
  const dialog = useRef(null);
  const [draft,setDraft] = useState(value);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [photoError,setPhotoError] = useState('');
  const [label,hint] = fields[field];
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  },[]);
  async function choose(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setPhotoError('');

    setBusy(true);
    try {
      if (!['image/jpeg','image/png'].includes(file.type) || file.size > 2097152) throw Error();
      const image = await createImageBitmap(file);
      const {width,height} = image;
      image.close();
      if (width > 4096 || height > 4096 || width*height > 12000000) throw Error();
      const reader = new FileReader();
      const url = await new Promise((resolve,reject)=>{
        reader.onload = ()=>resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      setDraft(url);
    } catch {
      setPhotoError('Choose a valid JPG or PNG within the size and dimension limits.');
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSave(draft);
      dialog.current.close();
    } catch {
      setError('Could not save changes. Check your session and try again.');
      setBusy(false);
    }
  }

  return <dialog className="profile-editor" ref={dialog} aria-labelledby="editor-title"
    onClose={close} onCancel={event=>{if (busy) event.preventDefault()}}>
    <h3 id="editor-title">{value ? 'Edit' : 'Add'} {label.toLowerCase()}</h3>
    <form onSubmit={submit}>
      <fieldset disabled={busy}>
        <p id="field-help">{hint}</p>
        {field === 'picture' ? <>
          {draft && <img src={draft} alt="Profile picture preview"/>}
          <label>Choose picture<input type="file" accept="image/jpeg,image/png" aria-describedby="field-help" onChange={choose}/></label>
          {draft && <button type="button" onClick={()=>{setDraft('');setPhotoError('')}}>Remove picture</button>}
          {photoError && <p role="alert">{photoError}</p>}
        </> : field === 'name' ?
          <label>{label}<input required pattern=".*\S.*" maxLength={120} value={draft} aria-describedby="field-help" onChange={e=>setDraft(e.target.value)}/></label> :
          <><label>{label}<textarea rows={6} maxLength={2000} aria-describedby="field-help" value={draft} onChange={e=>setDraft(e.target.value)}/></label>
          <small>{draft.length} / 2000</small></>}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={()=>dialog.current.close()}>Cancel</button>
          <button type="submit" disabled={!!photoError || draft===value}>{busy ? 'Working…' : 'Save changes'}</button>
        </footer>
      </fieldset>
    </form>
  </dialog>;
}

export function CareerProfile({profile,setProfile}) {
  const [data,setData] = useState(null);
  const [field,edit] = useState(null);
  const [error,setError] = useState(false);
  const [saved,setSaved] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    fetch(portfolio,{signal:controller.signal}).then(response=>{
      if (!response.ok) throw Error();
      return response.json();
    }).then(setData).catch(()=>{
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  },[]);

  const values = {...profile,...data};
  const initials = profile.name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase();
  const available = key => key==='name' || key==='details' || !!data;
  const filled = key => !!values[key]?.trim();
  const missing = Object.keys(fields).filter(key=>!filled(key));
  const percent = Math.round(100*(1-missing.length/Object.keys(fields).length));

  async function save(value) {
    const basic = field==='name' || field==='details';
    const response = await fetch(basic ? base : portfolio,{
      method:'PUT', headers:{'Content-Type':'application/json',...await csrfHeaders()},
      body:JSON.stringify({...(basic ? profile : data),[field]:value})
    });
    if (!response.ok) throw Error();
    const updated = await response.json();
    if (basic) setProfile(updated);
    else setData(updated);
    setSaved(fields[field][0]+' saved.');
  }

  function start(key) {
    setSaved('');
    edit(key);
  }

  function action(key) {
    const verb = filled(key) ? 'Edit' : 'Add';
    return <button className="profile-action" aria-label={verb+' '+fields[key][0].toLowerCase()} onClick={()=>start(key)}>
      {filled(key) ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4"/></svg> : '+'} {verb}
    </button>;
  }

  return <>
    <div className="identity profile-card">
      <button className="portrait" disabled={!data} aria-label={data?.picture ? 'Change profile picture' : (initials || '+')+' · Add profile picture'} onClick={()=>start('picture')}>
        {data?.picture ? <img src={data.picture} alt=""/> : initials || '+'}
        <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 7h5l2-3h4l2 3h5v13H3Z"/><circle cx="12" cy="13" r="4"/></svg>
      </button>
      <div><h3>{profile.name || 'Your name'}</h3>{action('name')}</div>
      {data && <div className="strength">
        <strong>Profile completion <span>{percent}%</span></strong>
        <progress value={percent} max="100" aria-label="Profile completion"/>
        {missing.length ? <button className="profile-action" onClick={()=>start(missing[0])}>Add {fields[missing[0]][0].toLowerCase()} →</button> : 'All sections complete'}
      </div>}
    </div>
    <div aria-live="polite">{saved && <p role="status">{saved}</p>}</div>
    {!data && (error ? <p role="alert">Career details could not be loaded. Refresh to retry.</p> : <p role="status">Loading career details…</p>)}
    <div className="profile-grid">
      <nav className="profile-card" aria-label="Profile sections">
        <h3>Quick links</h3>
        {sections.filter(available).map(key=><a key={key} href={'#seeker-'+key}>{fields[key][0]}
          <span aria-hidden="true" className={filled(key)?'done':''}>{filled(key)?'✓':'+'}</span></a>)}
      </nav>
      <div>
        {sections.filter(available).map(key=><section key={key} tabIndex={-1} id={'seeker-'+key} className="profile-card">
          <div className="profile-heading"><h3>{fields[key][0]}</h3>{action(key)}</div>
          {!filled(key) ? <p className="hint">{fields[key][1]}</p> : key==='skills' ?
            <ul>{values.skills.split(/[,\n]/).map(skill=>skill.trim()).filter(Boolean).map((skill,i)=><li key={i}>{skill}</li>)}</ul> :
            <p>{values[key]}</p>}
          {key==='certifications' && <Certificates/>}
        </section>)}
      </div>
    </div>
    {field && <Editor field={field} value={values[field] ?? ''} onSave={save} close={()=>edit(null)}/>}
  </>;
}
