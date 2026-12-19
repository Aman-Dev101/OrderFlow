const API_URL = import.meta.env.VITE_API_URL || "http://localhost:4000";

export async function api(path, { method = "GET", body, token } = {}) {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    const details = Array.isArray(data.details)
      ? data.details.map((d) => d.message).join(", ")
      : "";
    const error = new Error(details || data.error || "Something went wrong");
    error.status = res.status;
    throw error;
  }
  return data;
}