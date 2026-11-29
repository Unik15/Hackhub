import { axiosClient } from "./axiosClient";

/**
 * Self-service profile API. Everything here is scoped to the signed-in session
 * server-side — no user id or email is ever sent from the client.
 */

/** GET /profile — full editable profile for the current account. */
export async function fetchProfile() {
  const { data } = await axiosClient.get("/profile");
  return data?.user ?? null;
}

/** PUT /profile — partial update; only the keys provided are written. */
export async function updateProfile(payload) {
  const { data } = await axiosClient.put("/profile", payload);
  return data?.user ?? null;
}

/** POST /profile/avatar — upload a base64 data URL as the profile picture. */
export async function uploadAvatar(dataUrl) {
  const { data } = await axiosClient.post("/profile/avatar", { avatar: dataUrl });
  return data?.user ?? null;
}

/** GET /profile/hackathons — events this account registered for. */
export async function fetchMyHackathons() {
  const { data } = await axiosClient.get("/profile/hackathons");
  return data?.items ?? [];
}

/** GET /profile/saved — bookmarked listings, newest first. */
export async function fetchSavedHackathons() {
  const { data } = await axiosClient.get("/profile/saved");
  return data?.items ?? [];
}
