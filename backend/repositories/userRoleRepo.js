import { adminClient } from "../config/supabase.js";

const ROLE_COLUMNS = "id, user_id, role, created_at";

/** Returns the list of roles for a user, e.g. ["student", "organizer"]. */
export async function getUserRoles(userId) {
  const { data, error } = await adminClient
    .from("user_roles")
    .select(ROLE_COLUMNS)
    .eq("user_id", userId)
    .order("role", { ascending: true });

  if (error) throw error;
  return (data ?? []).map((row) => row.role);
}

/** Adds a role to a user. Returns true if inserted, false if already present. */
export async function addUserRole(userId, role) {
  const { data, error } = await adminClient
    .from("user_roles")
    .insert({ user_id: userId, role })
    .select(ROLE_COLUMNS)
    .maybeSingle();

  if (error) {
    if (error.code === "23505") return false; // unique (user_id, role)
    throw error;
  }
  return Boolean(data);
}

/** Removes a role from a user. */
export async function removeUserRole(userId, role) {
  const { error } = await adminClient
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role", role);
  if (error) throw error;
}

/** Returns true if the user has the given role. */
export async function hasRole(userId, role) {
  const { data, error } = await adminClient
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role", role)
    .maybeSingle();

  if (error) throw error;
  return Boolean(data);
}
