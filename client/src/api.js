const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const TOKEN_KEY = 'sweety_token';
const USER_KEY = 'sweety_user';

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function getStoredUser() {
  try {
    if (!localStorage.getItem(TOKEN_KEY)) return null;
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch (err) {
    return null;
  }
}

// One place for every API call: adds the JWT, parses JSON, turns failures into Error(message).
async function request(path, { method = 'GET', body, auth = true } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = localStorage.getItem(TOKEN_KEY);
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error('Cannot reach the server. Please check that the backend is running.');
  }

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    data = null;
  }

  if (!response.ok) {
    if (response.status === 401 && auth) {
      // token expired or invalid: log the user out
      clearSession();
      window.dispatchEvent(new Event('sweety:session-expired'));
    }
    throw new Error((data && data.message) || `Request failed (status ${response.status}).`);
  }
  return data;
}

export const api = {
  signup: (body) => request('/auth/signup', { method: 'POST', body, auth: false }),
  login: (body) => request('/auth/login', { method: 'POST', body, auth: false }),

  getReadings: (date) => request(`/readings?date=${encodeURIComponent(date)}`),
  addReading: (body) => request('/readings', { method: 'POST', body }),
  updateReading: (id, body) => request(`/readings/${id}`, { method: 'PUT', body }),
  deleteReading: (id) => request(`/readings/${id}`, { method: 'DELETE' }),

  getDailyReport: (date) => request(`/reports/daily?date=${encodeURIComponent(date)}`),
  getMonthToDateReport: (date) => request(`/reports/month-to-date?date=${encodeURIComponent(date)}`),
  getPreviousMonthReport: (date) => request(`/reports/previous-month?date=${encodeURIComponent(date)}`),
};
