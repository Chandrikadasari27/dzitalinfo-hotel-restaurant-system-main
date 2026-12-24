const ACTIVE_SESSION_KEY = "active_login_session";

export function getActiveLoginSession() {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setActiveLoginSession(session) {
  localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify(session));
}

export function clearActiveLoginSession() {
  localStorage.removeItem(ACTIVE_SESSION_KEY);
}

export async function recordLoginActivity({ apiUrl, apiKey, apiPswd, user }) {
  const now = new Date();
  const createdDate = now.toISOString().slice(0, 10);
  const createdTime = now.toTimeString().slice(0, 8);

  const payload = {
    user_id: user?.id ?? 0,
    user_name: user?.login_name ?? user?.user_name ?? "",
    login_type: Number(user?.login_type ?? 1),
    login_place: "Web",
    latitude: "",
    longitude: "",
    extra_hours: "00:00:00",
    minus_hours: "00:00:00",
    created_date: createdDate,
    created_time: createdTime,
  };

  const url = `${apiUrl}?key=${encodeURIComponent(apiKey)}&pswd=${encodeURIComponent(apiPswd)}&transac=insert_log_details`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const data = await res.json();
  const logId = Number(data?.id || 0);

  setActiveLoginSession({
    logId,
    userId: payload.user_id,
    userName: payload.user_name,
    loginDate: createdDate,
    loginTime: createdTime,
  });

  return data;
}