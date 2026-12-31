import { csrfHeaders } from '../auth/authApi.js';

export const applicationStatuses = {
  PENDING: 'Awaiting confirmation',
  JOB_UNAVAILABLE: 'Job unavailable',
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  SHORTLISTED: 'Shortlisted',
  REJECTED: 'Rejected',
  HIRED: 'Hired',
};

export async function applicationRequest(path, { method = 'GET', data, signal } = {}) {
  const headers = method === 'GET' ? {} : await csrfHeaders();
  let body = data;
  if (data && !(data instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(data);
  }
  const response = await fetch(path, { method, headers, body, signal });
  if (!response.ok) {
    const error = new Error('Application request failed');
    error.status = response.status;
    throw error;
  }
  return response.json();
}
