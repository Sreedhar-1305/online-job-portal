import {useRef, useState} from 'react';
import {applicationRequest} from '../applications/applicationsApi.js';
import {useApplicationData} from '../applications/useApplicationData.js';

const endpoint = '/api/me/profile/certificates';

export function Certificates() {
  const input = useRef(null);
  const {data, error} = useApplicationData(endpoint);
  const [added, setAdded] = useState([]);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState('');
  const [message, setMessage] = useState('');

  async function upload(event) {
    const file = event.target.files[0];
    if (!file) return;
    event.target.value = '';
    setMessage('');
    setFailure('');
    if (!file.size || file.size > 5242880 || file.type !== 'application/pdf' ||
        !/\.pdf$/i.test(file.name) || file.name.length > 200) {
      setFailure('Choose a nonempty PDF up to 5 MB with a filename of 200 characters or fewer.');
      return;
    }
    const body = new FormData();
    body.append('file', file);
    setBusy(true);
    try {
      const saved = await applicationRequest(endpoint, {method:'POST', data:body});
      setAdded(current => [saved, ...current]);
      setMessage(saved.fileName + ' uploaded.');
    } catch (problem) {
      setFailure([400,413,415].includes(problem.status)
        ? 'Choose a valid PDF up to 5 MB.'
        : 'Certificate upload failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  const files = [...added, ...(data ?? []).filter(file => !added.some(item => item.id === file.id))];
  return <div className="certificates">
    <input hidden type="file" accept=".pdf,application/pdf" ref={input} onChange={upload}/>
    <button type="button" aria-describedby="certificate-help" aria-disabled={busy}
      onClick={()=>{if (!busy) input.current.click()}}>
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 16V3m-6 6 6-6 6 6M3 15v5h18v-5"/>
      </svg>
      Upload certificate
    </button>
    <small id="certificate-help">Private PDF · Up to 5 MB</small>
    {error && <p role="alert">Could not load previous uploads. Refresh to retry.</p>}
    {failure && <p role="alert">{failure}</p>}
    {(busy || message) && <p role="status">{busy ? 'Uploading…' : message}</p>}
    {files.map(file => <a key={file.id} href={endpoint+'/'+file.id} download={file.fileName}>
      <span>{file.fileName}</span> Download
    </a>)}
  </div>;
}
