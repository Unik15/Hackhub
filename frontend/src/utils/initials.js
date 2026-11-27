/**
 * Initials avatar helper — there is no upload storage, so every avatar in the
 * app is derived from the name (falling back to the email handle).
 *
 * Kept dependency-free so it can be unit-tested without React.
 */
export function getInitials(name, email) {
  const source = typeof name === "string" ? name.trim() : "";
  if (source) {
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  const handle = typeof email === "string" ? email.split("@")[0].replace(/[^a-zA-Z0-9]/g, "") : "";
  return handle.slice(0, 2).toUpperCase() || "HH";
}
