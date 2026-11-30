import bcrypt from "bcryptjs";
import { adminClient } from "../config/supabase.js";
import { getUserRoles } from "./userRoleRepo.js";

// Every column except `password`. Used everywhere a full row isn't
// actually needed — which, before this change, was every read path in
// this file: findById(), createUser(), updateProfile(), and
// listUsersForDigest() were all pulling the bcrypt hash into the app
// process on every call despite toUser() never reading it.
const SAFE_USER_COLUMNS =
  "id, name, email, email_verified, email_verified_at, role, phone, college, avatar_url, headline, about, " +
  "github_url, linkedin_url, portfolio_url, skills, experience, interests, city, latitude, longitude, " +
  "preferred_mode, notify_email, notify_whatsapp, notify_daily_digest, created_at";

/** Map a Postgres row (snake_case) to the camelCase shape the rest of the app expects. */
function toUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: row.email_verified === true,
    emailVerifiedAt: row.email_verified_at || null,
    role: row.role || "user",
    phone: row.phone,
    college: row.college || null,
    avatarUrl: row.avatar_url || null,
    headline: row.headline || null,
    about: row.about || null,
    links: {
      github: row.github_url || null,
      linkedin: row.linkedin_url || null,
      portfolio: row.portfolio_url || null,
    },
    profile: {
      skills: row.skills || [],
      experience: row.experience,
      interests: row.interests || [],
      city: row.city,
      location: {
        coordinates: [row.longitude ?? 0, row.latitude ?? 0], // [lng, lat], mirrors old GeoJSON shape
      },
      preferredMode: row.preferred_mode,
    },
    notificationPrefs: {
      email: row.notify_email,
      whatsapp: row.notify_whatsapp,
      dailyDigest: row.notify_daily_digest,
    },
    createdAt: row.created_at,
  };
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 10);
}

export async function createUser({ name, email, password, college }) {
  const hashed = await hashPassword(password);

  const { data, error } = await adminClient
    .from("users")
    .insert({
      name,
      email: email.toLowerCase(),
      password: hashed,
      college: college?.trim() || null,
      email_verified: false,
    })
    .select(SAFE_USER_COLUMNS)
    .single();

  if (error) {
    if (error.code === "23505") throw Object.assign(new Error("Email already registered"), { status: 409 });
    throw error;
  }
  const user = toUser(data);
  // Return the raw user without roles. Callers (student signup, host signup)
  // are responsible for assigning the appropriate role explicitly.
  return user;
}

export async function findByEmail(email) {
  const { data, error } = await adminClient
    .from("users")
    .select(SAFE_USER_COLUMNS)
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return toUser(data);
}

export async function deleteUnverifiedUser(id) {
  const { error } = await adminClient
    .from("users")
    .delete()
    .eq("id", id)
    .eq("email_verified", false);
  if (error) throw error;
}

/** Includes the password hash — only for internal login comparison, never returned to the client. */
export async function findByEmailWithPassword(email) {
  const { data, error } = await adminClient
    .from("users")
    .select("*")
    .eq("email", email.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data; // raw row, keep password field for bcrypt.compare
}

export async function comparePassword(rawRow, candidate) {
  return bcrypt.compare(candidate, rawRow.password);
}

export async function findById(id) {
  const { data, error } = await adminClient
    .from("users")
    .select(SAFE_USER_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return toUser(data);
}

/** Finds a user by id and attaches their roles array from user_roles. */
export async function findUserWithRoles(id) {
  const user = await findById(id);
  if (!user) return null;
  const roles = await getUserRoles(id);
  return { ...user, roles };
}

export async function updateProfile(id, { name, profile = {}, phone, notificationPrefs }) {
  const patch = {};

  if (name) patch.name = name;
  if (profile.avatarUrl !== undefined) patch.avatar_url = profile.avatarUrl || null;
  if (profile.headline !== undefined) patch.headline = profile.headline || null;
  if (profile.about !== undefined) patch.about = profile.about || null;
  if (profile.links) {
    if (profile.links.github !== undefined) patch.github_url = profile.links.github || null;
    if (profile.links.linkedin !== undefined) patch.linkedin_url = profile.links.linkedin || null;
    if (profile.links.portfolio !== undefined) patch.portfolio_url = profile.links.portfolio || null;
  }
  if (profile.skills) patch.skills = profile.skills;
  if (profile.interests) patch.interests = profile.interests;
  if (profile.experience) patch.experience = profile.experience;
  if (profile.city !== undefined) patch.city = profile.city;
  if (profile.preferredMode) patch.preferred_mode = profile.preferredMode;
  if (profile.location?.coordinates) {
    const [lng, lat] = profile.location.coordinates;
    patch.longitude = lng;
    patch.latitude = lat;
  }
  if (phone) patch.phone = phone;
  if (notificationPrefs?.email !== undefined) patch.notify_email = notificationPrefs.email;
  if (notificationPrefs?.whatsapp !== undefined) patch.notify_whatsapp = notificationPrefs.whatsapp;
  if (notificationPrefs?.dailyDigest !== undefined) patch.notify_daily_digest = notificationPrefs.dailyDigest;

  const { data, error } = await adminClient
    .from("users")
    .update(patch)
    .eq("id", id)
    .select(SAFE_USER_COLUMNS)
    .single();

  if (error) throw error;
  return toUser(data);
}

export async function listUsersForDigest(limit = 200, offset = 0) {
  const { data, error } = await adminClient
    .from("users")
    .select(SAFE_USER_COLUMNS)
    .eq("notify_daily_digest", true)
    .eq("email_verified", true)
    .order("id") // stable order — required for offset pagination to not skip/repeat rows across pages
    .range(offset, offset + limit - 1);
  if (error) throw error;
  return data.map(toUser);
}

export async function toggleSavedHackathon(userId, hackathonId) {
  const { data: existing, error: findErr } = await adminClient
    .from("saved_hackathons")
    .select("*")
    .eq("user_id", userId)
    .eq("hackathon_id", hackathonId)
    .maybeSingle();
  if (findErr) throw findErr;

  if (existing) {
    const { error } = await adminClient
      .from("saved_hackathons")
      .delete()
      .eq("user_id", userId)
      .eq("hackathon_id", hackathonId);
    if (error) throw error;
    return { saved: false };
  }

  const { error } = await adminClient
    .from("saved_hackathons")
    .insert({ user_id: userId, hackathon_id: hackathonId });
  if (error) throw error;
  return { saved: true };
}
