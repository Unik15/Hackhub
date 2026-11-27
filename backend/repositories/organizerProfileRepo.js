import { adminClient } from "../config/supabase.js";

const PROFILE_COLUMNS = "*";

/** Creates an organizer profile for a user. */
export async function createOrganizerProfile({
  userId,
  organizationName,
  designation,
  organizerType,
  contactEmail,
  website,
}) {
  const payload = {
    user_id: userId,
    organization_name: organizationName?.trim() || "",
    designation: designation?.trim() || "",
    organizer_type: organizerType || "other",
    contact_email: contactEmail?.trim() || null,
  };

  // Only include website if provided; gracefully handle missing column
  if (website && website.trim()) {
    payload.website = website.trim();
  }

  const { data, error } = await adminClient
    .from("organizer_profiles")
    .insert(payload)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    // If website column doesn't exist yet, retry without it
    if (error.message && error.message.includes("website") && payload.website) {
      delete payload.website;
      const { data: retryData, error: retryError } = await adminClient
        .from("organizer_profiles")
        .insert(payload)
        .select("id, user_id, organization_name, designation, organizer_type, contact_email, created_at, updated_at")
        .single();
      if (retryError) throw retryError;
      return retryData;
    }
    throw error;
  }
  return data;
}

/** Gets the organizer profile for a user, or null. */
export async function getOrganizerProfile(userId) {
  const { data, error } = await adminClient
    .from("organizer_profiles")
    .select(PROFILE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle();

  if (error) throw error;
  return data ?? null;
}

/** Updates an organizer profile. */
export async function updateOrganizerProfile(userId, updates) {
  const patch = {};
  if (updates.organizationName !== undefined)
    patch.organization_name = updates.organizationName.trim();
  if (updates.designation !== undefined)
    patch.designation = updates.designation.trim();
  if (updates.organizerType !== undefined)
    patch.organizer_type = updates.organizerType;
  if (updates.contactEmail !== undefined)
    patch.contact_email = updates.contactEmail?.trim() || null;
  if (updates.website !== undefined)
    patch.website = updates.website?.trim() || null;

  const { data, error } = await adminClient
    .from("organizer_profiles")
    .update(patch)
    .eq("user_id", userId)
    .select(PROFILE_COLUMNS)
    .single();

  if (error) {
    // If website column doesn't exist, retry without it
    if (error.message && error.message.includes("website") && patch.website !== undefined) {
      delete patch.website;
      const { data: retryData, error: retryError } = await adminClient
        .from("organizer_profiles")
        .update(patch)
        .eq("user_id", userId)
        .select("*")
        .single();
      if (retryError) throw retryError;
      return retryData;
    }
    throw error;
  }
  return data;
}
