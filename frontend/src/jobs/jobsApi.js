import { csrfHeaders } from '../auth/authApi.js';

export const employmentTypes = {
  FULL_TIME: 'Full-time',
  PART_TIME: 'Part-time',
  CONTRACT: 'Contract',
  INTERNSHIP: 'Internship',
};

export async function jobRequest(path, { method = 'GET', data, signal } = {}) {
  const headers = method === 'GET' ? {} : await csrfHeaders();
  if (data) headers['Content-Type'] = 'application/json';
  const response = await fetch(path, {
    method, headers, body: data ? JSON.stringify(data) : undefined, signal,
  });
  if (!response.ok) {
    const error = new Error('Jobs request failed');
    error.status = response.status;
    throw error;
  }
  return response.json();
}
