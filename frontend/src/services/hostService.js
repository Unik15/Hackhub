import { axiosClient } from "./axiosClient";

/** GET /api/host/portal — returns the appropriate host flow based on session. */
export async function fetchHostPortal() {
  const { data } = await axiosClient.get("/host/portal");
  return data;
}

/** POST /api/host/register — creates a new organizer account. */
export async function hostRegister(payload) {
  const { data } = await axiosClient.post("/host/register", payload, { timeout: 20000 });
  return data;
}

/** POST /api/host/onboard — adds organizer role to existing logged-in user. */
export async function hostOnboard(payload) {
  const { data } = await axiosClient.post("/host/onboard", payload, { timeout: 20000 });
  return data;
}
