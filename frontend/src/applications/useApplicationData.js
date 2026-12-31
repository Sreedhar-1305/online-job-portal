import { useEffect, useState } from 'react';
import { applicationRequest } from './applicationsApi.js';

export function useApplicationData(path) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const request = new AbortController();
    applicationRequest(path, { signal: request.signal })
      .then(data => setResult({ path, data }))
      .catch(error => {
        if (error.name !== 'AbortError') setResult({ path, error });
      });
    return () => request.abort();
  }, [path]);
  return result?.path === path ? result : {};
}
