import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  Check,
  ExternalLink,
  Github,
  GraduationCap,
  Linkedin,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  RotateCcw,
  Ticket,
} from "lucide-react";
import Seo from "@/components/Seo";
import { useAuth } from "@/context/AuthContext";
import { toast } from "@/hooks/use-toast";
import {
  fetchMyHackathons,
  fetchProfile,
  fetchSavedHackathons,
  updateProfile,
  uploadAvatar,
} from "@/services/profile";
import { toggleSavedHackathon } from "@/services/hackathons";
import { formatHackathonSchedule, safeFormatDate } from "@/utils/date";
import { getInitials } from "@/utils/initials";
import { getErrorMessage } from "@/utils/errors";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "joined", label: "My hackathons" },
  { id: "saved", label: "Saved" },
  { id: "settings", label: "Settings" },
];

const EXPERIENCE_LABEL = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

const MODE_LABEL = {
  online: "Online",
  offline: "Offline",
  both: "Online + offline",
};

const STATUS_STYLES = {
  upcoming: "bg-secondary/10 text-secondary",
  active: "bg-primary/15 text-primary",
  expired: "bg-muted text-muted-foreground",
};

function statusLabel(status) {
  if (status === "active") return "live";
  if (status === "expired") return "ended";
  return status || "unknown";
}

export default function Profile() {
  const { user, refresh } = useAuth();
  const [params, setParams] = useSearchParams();

  const requestedTab = params.get("tab");
  const tab = TABS.some((item) => item.id === requestedTab) ? requestedTab : "overview";

  const [profile, setProfile] = useState(null);
  const [joined, setJoined] = useState([]);
  const [saved, setSaved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileData, joinedData, savedData] = await Promise.all([
        fetchProfile(),
        fetchMyHackathons(),
        fetchSavedHackathons(),
      ]);
      setProfile(profileData);
      setJoined(joinedData);
      setSaved(savedData);
    } catch (err) {
      setError(getErrorMessage(err, "Couldn't load your profile."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const setTab = (next) => {
    if (next === "overview") setParams({}, { replace: true });
    else setParams({ tab: next }, { replace: true });
  };

  // Prefer the freshly fetched row so edits show immediately; the session user
  // is the fallback while the request is in flight.
  const person = profile || user;
  const initials = getInitials(person?.name, person?.email);

  const upcomingCount = useMemo(
    () => joined.filter((item) => item.status === "upcoming" || item.status === "active").length,
    [joined]
  );

  const strength = useMemo(() => {
    const checks = [
      { label: "Headline added", done: Boolean(person?.headline) },
      { label: "College & city set", done: Boolean(person?.college && person?.profile?.city) },
      { label: "At least 3 skills", done: (person?.profile?.skills?.length ?? 0) >= 3 },
      { label: "About section", done: Boolean(person?.about) },
    ];
    const done = checks.filter((item) => item.done).length;
    return { checks, pct: Math.round((done / checks.length) * 100) };
  }, [person]);

  const activity = useMemo(() => {
    const events = [
      ...joined.map((item) => ({
        id: `joined-${item.id}`,
        kind: "joined",
        at: item.joinedAt,
        title: `Joined ${item.title}`,
      })),
      ...saved.map((item) => ({
        id: `saved-${item.id}`,
        kind: "saved",
        at: item.savedAt,
        title: `Saved ${item.title}`,
      })),
    ];

    return events
      .filter((event) => event.at)
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 8);
  }, [joined, saved]);

  const handleSavedChange = async (hackathon) => {
    try {
      const isSaved = await toggleSavedHackathon(hackathon.id);
      if (!isSaved) {
        setSaved((rows) => rows.filter((row) => row.id !== hackathon.id));
        toast({ title: "Removed from saved" });
      } else {
        setSaved((rows) => rows.some((row) => row.id === hackathon.id) ? rows : [hackathon, ...rows]);
        toast({ title: "Saved for later" });
      }
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Couldn't update saved",
        description: getErrorMessage(err, "Please try again."),
      });
    }
  };

  const handleSavedProfile = (nextProfile) => {
    setProfile(nextProfile);
    refresh?.();
  };

  if (loading) return <ProfileSkeleton />;

  if (error) {
    return (
      <div className="container py-12">
        <Seo title="My profile" noindex />
        <div className="flex flex-col items-center gap-3 rounded border border-destructive/30 bg-destructive/5 py-16 text-center">
          <AlertTriangle size={26} className="text-destructive" />
          <p className="font-ui text-sm text-foreground">{error}</p>
          <button
            onClick={load}
            className="mt-2 inline-flex items-center gap-1.5 rounded border border-border px-4 py-2 text-sm font-ui text-foreground hover:bg-muted"
          >
            <RotateCcw size={14} /> Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container py-10">
      <Seo title="My profile" noindex />

      {/* Cover + identity */}
      <div className="overflow-hidden rounded-lg border border-border">
        <div
          className="relative h-32 sm:h-44"
          style={{
            background:
              "radial-gradient(900px 220px at 12% -40%, rgba(242,169,59,.55), transparent 65%), radial-gradient(700px 260px at 88% 140%, rgba(52,85,200,.22), transparent 62%), linear-gradient(102deg,#F6F1E4,#EFE9D9 55%,#F4EEE0)",
          }}
        >
          <span className="absolute inset-y-5 left-6 border-l border-dashed border-foreground/20" />
          <div className="absolute right-6 top-5 text-right font-stub text-[10px] uppercase tracking-[0.3em] text-foreground/35 sm:right-8 sm:top-6">
            member pass
            <span className="mt-1 block font-heading text-2xl tracking-widest text-foreground/20">
              HK-{new Date(person?.createdAt || Date.now()).getFullYear()}
            </span>
          </div>
        </div>

        <div className="bg-card px-5 sm:px-8">
          <div className="flex flex-col gap-4 pb-5 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex items-start gap-4">
              {person?.avatarUrl ? (
                <img
                  src={person.avatarUrl}
                  alt={person?.name || "Profile"}
                  className="h-20 w-20 shrink-0 rounded-full border-4 border-card object-cover sm:h-24 sm:w-24"
                />
              ) : (
                <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-card bg-gradient-to-br from-[#F7C06A] to-[#E9962A] font-heading text-2xl font-bold text-[#231B08] sm:h-24 sm:w-24">
                  {initials}
                </span>
              )}

              <div className="min-w-0 pb-1 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-heading text-3xl leading-none sm:text-4xl">
                    {person?.name || "Your name"}
                  </h1>
                  {person?.emailVerified && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-secondary/20 bg-secondary/10 px-2 py-0.5 font-ui text-[10.5px] font-semibold text-secondary">
                      <Check size={10} strokeWidth={3} /> Verified
                    </span>
                  )}
                </div>

                <p className="mt-2 max-w-xl font-body text-sm text-foreground/80">
                  {person?.headline || "Add a headline so organizers know what you build."}
                </p>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-body text-xs text-muted-foreground">
                  {person?.college && (
                    <span className="inline-flex items-center gap-1.5">
                      <GraduationCap size={13} /> {person.college}
                    </span>
                  )}
                  {person?.profile?.city && (
                    <span className="inline-flex items-center gap-1.5">
                      <MapPin size={13} /> {person.profile.city}
                    </span>
                  )}
                  <span>Joined {safeFormatDate(person?.createdAt, { month: "short", year: "numeric" })}</span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 gap-2 pb-1 sm:pt-4">
              <button
                onClick={() => setTab("settings")}
                className="inline-flex items-center gap-1.5 rounded border border-border px-4 py-2 font-ui text-sm text-foreground transition-colors hover:bg-muted"
              >
                <Pencil size={14} /> Edit profile
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 divide-x divide-border border-t border-border">
            <Stat value={joined.length} label="Hackathons joined" />
            <Stat value={saved.length} label="Saved" />
            <Stat value={upcomingCount} label="Upcoming" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-6 overflow-x-auto border-b border-border">
        {TABS.map((item) => {
          const count =
            item.id === "joined" ? joined.length : item.id === "saved" ? saved.length : null;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              aria-current={active ? "page" : undefined}
              className={`-mb-px flex shrink-0 items-center gap-2 border-b-2 pb-3 pt-1 font-ui text-xs font-semibold uppercase tracking-wider transition-colors ${
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              {item.label}
              {count !== null && (
                <span className="rounded-full border border-border bg-muted px-1.5 font-stub text-[10px] text-muted-foreground">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        {tab === "overview" && (
          <Overview
            person={person}
            activity={activity}
            strength={strength}
            onEdit={() => setTab("settings")}
            onManageSaved={() => setTab("saved")}
          />
        )}

        {tab === "joined" && (
          <ListingsPanel
            emptyIcon={Ticket}
            emptyTitle="No hackathons joined yet"
            emptyBody="Register for an event from Explore and it will show up here automatically."
            items={joined}
            dateKey="joinedAt"
            dateLabel="Joined"
          />
        )}

        {tab === "saved" && (
          <ListingsPanel
            emptyIcon={Bookmark}
            emptyTitle="Nothing saved yet"
            emptyBody="Bookmark any listing and it lands here for later."
            items={saved}
            dateKey="savedAt"
            dateLabel="Saved"
            onRemove={handleSavedChange}
          />
        )}

        {tab === "settings" && (
          <SettingsForm person={person} onSaved={handleSavedProfile} />
        )}
      </div>
    </div>
  );
}

function Stat({ value, label }) {
  return (
    <div className="px-1 py-4 text-center sm:px-4 sm:text-left">
      <p className="font-stub text-2xl font-semibold leading-none text-foreground">{value}</p>
      <p className="mt-1.5 font-ui text-[10.5px] uppercase tracking-wider text-muted-foreground">
        {label}
      </p>
    </div>
  );
}

function Overview({ person, activity, strength, onEdit, onManageSaved }) {
  const skills = person?.profile?.skills ?? [];
  const interests = person?.profile?.interests ?? [];
  const links = [
    { key: "github", label: "GitHub", value: person?.links?.github, icon: Github },
    { key: "linkedin", label: "LinkedIn", value: person?.links?.linkedin, icon: Linkedin },
    { key: "portfolio", label: "Portfolio", value: person?.links?.portfolio, icon: Link2 },
  ].filter((item) => item.value);

  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-4">
        <Card title="About">
          {person?.about ? (
            <p className="whitespace-pre-line font-body text-sm leading-relaxed text-foreground/80">
              {person.about}
            </p>
          ) : (
            <p className="font-body text-sm text-muted-foreground">
              No intro yet. A couple of lines about what you build goes a long way.
            </p>
          )}
          <button
            onClick={onEdit}
            className="mt-2 font-ui text-xs font-semibold text-secondary hover:underline"
          >
            {person?.about ? "Edit about" : "Add about"}
          </button>
        </Card>

        <Card title="Skills & interests">
          <ChipGroup label="Skills" values={skills} tone="skill" onAdd={onEdit} />
          <ChipGroup label="Interests" values={interests} tone="interest" onAdd={onEdit} />
        </Card>

        <Card title="Links">
          {links.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-body text-sm text-muted-foreground">
                Add your GitHub, LinkedIn or portfolio so people can find your work.
              </p>
              <button
                onClick={onEdit}
                className="font-ui text-xs font-semibold text-secondary hover:underline"
              >
                Add links
              </button>
            </div>
          ) : (
            <div className="flex flex-col">
              {links.map(({ key, label, value, icon: Icon }, index) => (
                <a
                  key={key}
                  href={hrefFor(value)}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={`flex items-center gap-3 py-2.5 ${
                    index > 0 ? "border-t border-muted" : ""
                  }`}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded bg-muted text-foreground/70">
                    <Icon size={14} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-ui text-sm font-medium text-foreground">{label}</span>
                    <span className="block truncate font-body text-xs text-muted-foreground">
                      {prettyLink(value)}
                    </span>
                  </span>
                  <ExternalLink size={13} className="ml-auto shrink-0 text-muted-foreground" />
                </a>
              ))}
            </div>
          )}
        </Card>

        <Card title="Activity">
          {activity.length === 0 ? (
            <p className="font-body text-sm text-muted-foreground">
              Joined and saved events will appear here as you use HackHub.
            </p>
          ) : (
            <div className="relative flex flex-col gap-4 border-l border-dashed border-border pl-5">
              {activity.map((event) => (
                <div key={event.id} className="relative">
                  <span
                    className={`absolute -left-[26px] top-1.5 h-2.5 w-2.5 rounded-full ${
                      event.kind === "saved" ? "bg-primary" : "bg-secondary"
                    }`}
                  />
                  <p className="font-body text-sm text-foreground">{event.title}</p>
                  <p className="mt-0.5 font-stub text-[10.5px] uppercase tracking-wider text-muted-foreground">
                    {safeFormatDate(event.at) || "—"} · {event.kind}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card title="Profile strength">
          <div className="flex items-center gap-4">
            <div
              className="grid h-[74px] w-[74px] shrink-0 place-items-center rounded-full"
              style={{
                background: `conic-gradient(hsl(var(--primary)) 0 ${strength.pct}%, hsl(var(--muted)) ${strength.pct}% 100%)`,
              }}
            >
              <div className="grid h-[58px] w-[58px] place-items-center rounded-full bg-card font-heading text-xl font-bold">
                {strength.pct}%
              </div>
            </div>
            <div>
              <p className="font-ui text-sm font-semibold text-foreground">
                {strength.pct === 100 ? "All set" : strength.pct >= 50 ? "Looking good" : "Getting started"}
              </p>
              <p className="mt-1 font-body text-xs text-muted-foreground">
                {strength.pct === 100
                  ? "Your profile is complete."
                  : "Complete the checklist to stand out."}
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2 border-t border-muted pt-3.5">
            {strength.checks.map((check) => (
              <div
                key={check.label}
                className={`flex items-center gap-2 font-body text-sm ${
                  check.done ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                <span
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded border ${
                    check.done ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"
                  }`}
                >
                  {check.done && <Check size={10} strokeWidth={4} />}
                </span>
                {check.label}
              </div>
            ))}
          </div>
        </Card>

        <Card title="Details">
          <DetailRow label="Experience" value={EXPERIENCE_LABEL[person?.profile?.experience] || "—"} />
          <DetailRow label="Preferred mode" value={MODE_LABEL[person?.profile?.preferredMode] || "—"} />
          <DetailRow label="Email" value={person?.emailVerified ? "Verified" : "Not verified"} />
          <DetailRow
            label="Member since"
            value={safeFormatDate(person?.createdAt, { month: "short", year: "numeric" }) || "—"}
          />
        </Card>

        <Card title="Quick actions">
          <div className="flex flex-col gap-2">
            <Link
              to="/explore"
              className="flex w-full items-center justify-between rounded bg-primary px-4 py-2.5 font-ui text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Browse explore <ArrowUpRight size={14} />
            </Link>
            <button
              onClick={onEdit}
              className="flex w-full items-center justify-between rounded border border-border px-4 py-2.5 font-ui text-sm text-foreground transition-colors hover:bg-muted"
            >
              Edit profile <Pencil size={14} />
            </button>
            <button
              onClick={onManageSaved}
              className="flex w-full items-center justify-between rounded border border-border px-4 py-2.5 font-ui text-sm text-foreground transition-colors hover:bg-muted"
            >
              Saved hackathons <Bookmark size={14} />
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}

function ListingsPanel({ items, emptyIcon: Icon, emptyTitle, emptyBody, dateKey, dateLabel, onRemove }) {
  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card px-6 py-14 text-center">
        <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-muted text-muted-foreground">
          <Icon size={20} />
        </div>
        <h2 className="font-heading text-2xl text-foreground">{emptyTitle}</h2>
        <p className="mx-auto mt-2 max-w-md font-body text-sm text-muted-foreground">{emptyBody}</p>
        <Link
          to="/explore"
          className="mt-5 inline-flex items-center gap-1.5 rounded bg-primary px-5 py-2.5 font-ui text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Explore hackathons <ArrowUpRight size={14} />
        </Link>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      {items.map((item, index) => {
        const schedule = formatHackathonSchedule(item.startDate, item.endDate);
        const status = statusLabel(item.status);
        return (
          <div
            key={item.id}
            className={`flex items-stretch ${index > 0 ? "border-t border-border" : ""}`}
          >
            <div className="min-w-0 flex-1 p-4 sm:px-5">
              <Link to={`/hackathon/${item.id}`} className="font-heading text-lg leading-tight text-foreground hover:underline">
                {item.title}
              </Link>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={12} /> {schedule.dateLabel}
                </span>
                {item.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={12} /> {item.location}
                  </span>
                )}
                <span>
                  {dateLabel} {safeFormatDate(item[dateKey]) || "—"}
                </span>
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-end justify-center gap-2 border-l border-dashed border-border px-4 py-4">
              <span
                className={`rounded-full px-2.5 py-1 font-ui text-[10.5px] font-semibold capitalize ${
                  STATUS_STYLES[item.status] || "bg-muted text-muted-foreground"
                }`}
              >
                {status}
              </span>
              {onRemove && (
                <button
                  onClick={() => onRemove(item)}
                  className="inline-flex items-center gap-1 font-ui text-[11px] font-semibold text-muted-foreground hover:text-destructive"
                >
                  <Bookmark size={11} /> Remove
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function SettingsForm({ person, onSaved }) {
  const [form, setForm] = useState(() => ({
    name: person?.name || "",
    headline: person?.headline || "",
    about: person?.about || "",
    github: person?.links?.github || "",
    linkedin: person?.links?.linkedin || "",
    portfolio: person?.links?.portfolio || "",
    skills: (person?.profile?.skills ?? []).join(", "),
    interests: (person?.profile?.interests ?? []).join(", "),
    experience: person?.profile?.experience || "beginner",
    city: person?.profile?.city || "",
    preferredMode: person?.profile?.preferredMode || "both",
  }));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState(person?.avatarUrl || null);

  const set = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }));

  const handleAvatarChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      toast({ variant: "destructive", title: "Invalid file", description: "Only JPEG, PNG, WebP or GIF allowed." });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast({ variant: "destructive", title: "File too large", description: "Image must be 2 MB or smaller." });
      return;
    }
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const parseList = (value) =>
    value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 30);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (saving) return;

    const nextErrors = {};
    if (form.name.trim().length < 2) nextErrors.name = "Name must be at least 2 characters.";
    if (form.headline.trim().length > 160) nextErrors.headline = "Headline must be 160 characters or less.";
    if (form.about.trim().length > 2000) nextErrors.about = "About must be 2000 characters or less.";
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        profile: {
          headline: form.headline.trim(),
          about: form.about.trim(),
          links: {
            github: form.github.trim(),
            linkedin: form.linkedin.trim(),
            portfolio: form.portfolio.trim(),
          },
          skills: parseList(form.skills),
          interests: parseList(form.interests),
          experience: form.experience,
          preferredMode: form.preferredMode,
        },
      };

      // Upload the avatar first so the profile response below already carries
      // the new `avatarUrl` (PUT /profile only handles text fields).
      if (avatarFile) {
        const dataUrl = await fileToDataUrl(avatarFile);
        await uploadAvatar(dataUrl);
      }

      // Only send the city when it actually changed, so saving the form doesn't
      // re-run geocoding on every submit.
      if (form.city.trim() !== (person?.profile?.city || "")) {
        payload.profile.city = form.city.trim();
      }

      const updated = await updateProfile(payload);
      if (updated) onSaved(updated);
      toast({ title: "Profile updated" });
    } catch (err) {
      toast({
        variant: "destructive",
        title: "Couldn't save profile",
        description: getErrorMessage(err, "Please try again."),
      });
    } finally {
      setSaving(false);
    }
  };

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-4">
        <Card title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" error={errors.name}>
              <input value={form.name} onChange={set("name")} className={inputClass(errors.name)} maxLength={80} />
            </Field>
            <Field label="Profile picture">
              <div className="flex flex-col items-start gap-2">
                {avatarPreview ? (
                  <img
                    src={avatarPreview}
                    alt="Preview"
                    className="h-20 w-20 rounded-full object-cover border border-border"
                  />
                ) : (
                  <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center text-muted-foreground text-sm">
                    No image
                  </div>
                )}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleAvatarChange}
                  className="block w-full text-sm text-muted-foreground file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-primary file:text-primary-foreground hover:file:bg-primary/90 cursor-pointer"
                />
              </div>
            </Field>
            <Field label="City">
              <input
                value={form.city}
                onChange={set("city")}
                className={inputClass()}
                placeholder="Mumbai"
                maxLength={120}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Headline" error={errors.headline}>
                <input
                  value={form.headline}
                  onChange={set("headline")}
                  className={inputClass(errors.headline)}
                  placeholder="Full-stack builder · React + Supabase"
                  maxLength={160}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="About" error={errors.about}>
                <textarea
                  value={form.about}
                  onChange={set("about")}
                  rows={5}
                  className={`${inputClass(errors.about)} resize-y`}
                  placeholder="What you build, what you're learning, what you want to work on."
                  maxLength={2000}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card title="Skills & interests">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Skills" hint="Comma separated">
              <input
                value={form.skills}
                onChange={set("skills")}
                className={inputClass()}
                placeholder="React, Node.js, PostgreSQL"
              />
            </Field>
            <Field label="Interests" hint="Comma separated">
              <input
                value={form.interests}
                onChange={set("interests")}
                className={inputClass()}
                placeholder="AI / ML, Dev tools"
              />
            </Field>
            <Field label="Experience">
              <select value={form.experience} onChange={set("experience")} className={inputClass()}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </Field>
            <Field label="Preferred mode">
              <select value={form.preferredMode} onChange={set("preferredMode")} className={inputClass()}>
                <option value="both">Online + offline</option>
                <option value="online">Online</option>
                <option value="offline">Offline</option>
              </select>
            </Field>
          </div>
        </Card>

        <Card title="Links">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="GitHub">
              <input value={form.github} onChange={set("github")} className={inputClass()} placeholder="github.com/you" />
            </Field>
            <Field label="LinkedIn">
              <input value={form.linkedin} onChange={set("linkedin")} className={inputClass()} placeholder="in/you" />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Portfolio">
                <input value={form.portfolio} onChange={set("portfolio")} className={inputClass()} placeholder="you.dev" />
              </Field>
            </div>
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-4">
        <Card title="Save changes">
          <p className="font-body text-xs leading-relaxed text-muted-foreground">
            Your name, headline and skills are shown on your profile. Email and password are managed
            on the account security page.
          </p>
          <button
            type="submit"
            disabled={saving}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded bg-primary px-4 py-2.5 font-ui text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {saving ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Saving…
              </>
            ) : (
              "Save profile"
            )}
          </button>
        </Card>

        <Card title="Account">
          <DetailRow label="Email" value={person?.email || "—"} />
          <DetailRow label="Email status" value={person?.emailVerified ? "Verified" : "Not verified"} />
          <DetailRow label="Member since" value={safeFormatDate(person?.createdAt) || "—"} />
        </Card>
      </div>
    </form>
  );
}

function Card({ title, children }) {
  return (
    <section className="rounded border border-border bg-card p-5">
      <h2 className="mb-3 font-heading text-sm uppercase tracking-wider text-foreground">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, hint, error, children }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label className="font-ui text-xs font-medium text-muted-foreground">{label}</label>
        {hint && <span className="font-body text-[10.5px] text-muted-foreground">{hint}</span>}
      </div>
      {children}
      {error && <p className="mt-1 font-body text-xs text-destructive">{error}</p>}
    </div>
  );
}

function ChipGroup({ label, values, tone, onAdd }) {
  return (
    <div className="mt-1 first:mt-0">
      <p className="mb-2 font-stub text-[9.5px] uppercase tracking-[0.14em] text-muted-foreground">
        {label}
      </p>
      <div className="flex flex-wrap gap-2">
        {values.length === 0 && (
          <span className="font-body text-sm text-muted-foreground">Nothing added yet.</span>
        )}
        {values.map((value) => (
          <span
            key={value}
            className={`rounded-full border px-2.5 py-1 font-ui text-[11.5px] font-medium ${
              tone === "skill"
                ? "border-primary/40 bg-primary/15 text-[#6E4A06]"
                : "border-secondary/20 bg-secondary/10 text-[#27408F]"
            }`}
          >
            {value}
          </span>
        ))}
        <button
          type="button"
          onClick={onAdd}
          className="rounded-full border border-dashed border-border px-2.5 py-1 font-ui text-[11.5px] text-muted-foreground hover:bg-muted"
        >
          + Add
        </button>
      </div>
    </div>
  );
}

function DetailRow({ label, value }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-muted py-2 first:border-t-0 first:pt-0">
      <span className="font-stub text-[9.5px] uppercase tracking-[0.12em] text-muted-foreground">
        {label}
      </span>
      <span className="truncate font-ui text-xs font-semibold text-foreground">{value}</span>
    </div>
  );
}

function inputClass(hasError) {
  return `w-full rounded border bg-card px-3 py-2.5 font-body text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 ${
    hasError ? "border-destructive/60" : "border-border focus:border-primary"
  }`;
}

function hrefFor(value) {
  const trimmed = String(value).trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed.replace(/^\/+/, "")}`;
}

function prettyLink(value) {
  return String(value).replace(/^https?:\/\//i, "").replace(/\/$/, "");
}

function ProfileSkeleton() {
  return (
    <div className="container py-10">
      <div className="h-44 animate-pulse rounded-lg bg-muted" />
      <div className="mt-4 h-28 animate-pulse rounded bg-muted" />
      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded bg-muted" />
          ))}
        </div>
        <div className="space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    </div>
  );
}
