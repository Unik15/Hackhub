import { adminClient } from "../config/supabase.js";

const COLUMNS = `
  id, user_id, organization_name, organizer_type, reason, website,
  status, reviewed_by, reviewed_at, admin_note,
  onboarding_completed_at, created_at, updated_at
`;

/** Creates a new host access request. */
export async function createRequest({ userId, organizationName, organizerType, reason, website }) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .insert({
      user_id: userId,
      organization_name: organizationName.trim(),
      organizer_type: organizerType,
      reason: reason.trim(),
      website: website?.trim() || null,
      status: "pending",
    })
    .select(COLUMNS)
    .single();

  if (error) throw error;
  return data;
}

/** Returns the user's most recent request (any status). */
export async function findByUserId(userId) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .select(COLUMNS)
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Returns a pending request for a user, or null. */
export async function findPendingByUserId(userId) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("status", "pending")
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Returns an approved (not yet completed) request for a user, or null. */
export async function findApprovedByUserId(userId) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .select(COLUMNS)
    .eq("user_id", userId)
    .eq("status", "approved")
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Returns a single request by ID. */
export async function findById(id) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Lists requests for admin review. */
export async function listRequests({ status } = {}) {
  let query = adminClient.from("host_access_requests").select(COLUMNS);
  if (status && status !== "all") query = query.eq("status", status);
  const { data, error } = await query.order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Atomically approves a pending request. Returns the updated row or null if not pending. */
export async function approveRequest(id, adminUserId, note) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .update({
      status: "approved",
      reviewed_by: adminUserId,
      reviewed_at: new Date().toISOString(),
      admin_note: note?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending")
    .select(COLUMNS)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Atomically rejects a pending request. Returns the updated row or null if not pending. */
export async function rejectRequest(id, adminUserId, note) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .update({
      status: "rejected",
      reviewed_by: adminUserId,
      reviewed_at: new Date().toISOString(),
      admin_note: note?.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "pending")
    .select(COLUMNS)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Marks an approved request as completed after onboarding. */
export async function completeRequest(id) {
  const { data, error } = await adminClient
    .from("host_access_requests")
    .update({
      status: "completed",
      onboarding_completed_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("status", "approved")
    .select(COLUMNS)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}