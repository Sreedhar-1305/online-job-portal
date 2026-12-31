import { useEffect, useState } from 'react';
import { csrfHeaders } from '../auth/authApi.js';

const fields = ['Education','Experience','Skills','Certifications','Awards'];
const endpoint = '/api/me/profile/portfolio';

export function CareerProfile({name}) {
  const [data,setData] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [saved,setSaved] = useState(false);
  const [photoError,setPhotoError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint,{signal:controller.signal}).then(response=>{
      if (!response.ok) throw Error();
      return response.json();
    }).then(setData).catch(()=>{
      if (!controller.signal.aborted) setError('Career details could not be loaded. Refresh to retry.');
    });
    return () => controller.abort();
  },[]);

  function update(key,value) {
    setSaved(false);
    setError('');
    setData(current=>({...current,[key]:value}));
  }

  async function choose(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setPhotoError('');
    setSaved(false);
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
      update('picture',url);
    } catch {
      setPhotoError('Choose a valid JPG or PNG within the size and dimension limits.');
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSaved(false);
    try {
      const response = await fetch(endpoint,{method:'PUT',headers:{'Content-Type':'application/json',...await csrfHeaders()},body:JSON.stringify(data)});
      if (!response.ok) throw Error();
      setData(await response.json());
      setSaved(true);
    } catch {
      setError('Could not save career details. Check the picture and your session, then try again.');
    } finally {
      setBusy(false);
    }
  }

  return <section className="career">
    <h3>Career details</h3>
    {!data && !error && <p role="status">Loading career details…</p>}
    {data && <form onSubmit={save}>
      <fieldset disabled={busy}>
        <div className="photo-row">
          {data.picture ? <img src={data.picture} alt="Profile picture preview"/> :
            <span className="avatar" aria-hidden="true">{name?.trim()[0]?.toUpperCase() || '＋'}</span>}
          <div><label className="photo-picker">Choose picture
            <input type="file" aria-label="Profile picture" accept="image/jpeg,image/png" onChange={choose}/>
          </label>
          {data.picture && <button type="button" onClick={()=>{update('picture','');setPhotoError('')}}>Remove picture</button>}</div>
        </div>
        <p className="hint">JPG or PNG up to 2 MB and 12 MP. Maximum 4096 pixels per side. Saved as a square.</p>
        {photoError && <p role="alert">{photoError}</p>}
        {fields.map(label=>{
          const key=label.toLowerCase();
          return <p key={key}><label>{label}<textarea maxLength={2000} rows={2}
            value={data[key]} onChange={event=>update(key,event.target.value)}/></label></p>;
        })}
        <button type="submit">Save career details</button>
      </fieldset>
    </form>}
    {saved && <p role="status">Career details saved.</p>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
