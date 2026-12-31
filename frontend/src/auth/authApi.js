async function request(action, options) {
  const response = await fetch(`/api/auth/${action}`, options);
  if (!response.ok) {
    throw new AuthError(response.status);
  }
  return response;
}

export class AuthError extends Error {
  constructor(status) {
    super(`Authentication request failed (${status})`);
    this.status = status;
  }
}

export async function getSession() {
  try {
    return await (await request('session')).json();
  } catch (error) {
    if (error.status === 401) return null;
    throw error;
  }
}

export async function csrfHeaders() {
  const { headerName, token } = await (await request('csrf')).json();
  return { [headerName]: token };
}

export async function submitAuth(action, fields) {
  await request(action, {
    method: 'POST',
    headers: await csrfHeaders(),
    body: new URLSearchParams(fields),
  });
}
