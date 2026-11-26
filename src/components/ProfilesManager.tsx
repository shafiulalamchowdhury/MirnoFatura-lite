"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Archive,
  ArchiveRestore,
  Building2,
  Check,
  FilePlus2,
  Image as ImageIcon,
  Pencil,
  Plus,
  QrCode,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { ProfileRow } from "@/lib/db/schema";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RowActionMenu } from "@/components/RowActionMenu";

interface ProfilesManagerProps {
  initialProfiles: ProfileRow[];
}

interface ProfileFormState {
  name_en: string;
  name_ar: string;
  cr_number: string;
  vat_number: string;
  email: string;
  phone: string;
  website: string;
  address_en: string;
  address_ar: string;
  city: string;
  postal_code: string;
  country: string;
  bank_name: string;
  bank_account_name: string;
  iban: string;
  currency: string;
  default_vat_rate: string;
  zatca_qr_enabled: boolean;
  bilingual_enabled: boolean;
  invoice_prefix: string;
  next_invoice_number: string;
  default_notes_en: string;
  default_notes_ar: string;
  is_default: boolean;
}

const EMPTY_FORM: ProfileFormState = {
  name_en: "",
  name_ar: "",
  cr_number: "",
  vat_number: "",
  email: "",
  phone: "",
  website: "",
  address_en: "",
  address_ar: "",
  city: "",
  postal_code: "",
  country: "Saudi Arabia",
  bank_name: "",
  bank_account_name: "",
  iban: "",
  currency: "SAR",
  default_vat_rate: "15",
  zatca_qr_enabled: true,
  bilingual_enabled: true,
  invoice_prefix: "INV",
  next_invoice_number: "1",
  default_notes_en: "",
  default_notes_ar: "",
  is_default: false,
};

function profileToForm(profile: ProfileRow): ProfileFormState {
  return {
    name_en: profile.name_en,
    name_ar: profile.name_ar ?? "",
    cr_number: profile.cr_number ?? "",
    vat_number: profile.vat_number ?? "",
    email: profile.email ?? "",
    phone: profile.phone ?? "",
    website: profile.website ?? "",
    address_en: profile.address_en ?? "",
    address_ar: profile.address_ar ?? "",
    city: profile.city ?? "",
    postal_code: profile.postal_code ?? "",
    country: profile.country || "Saudi Arabia",
    bank_name: profile.bank_name ?? "",
    bank_account_name: profile.bank_account_name ?? "",
    iban: profile.iban ?? "",
    currency: profile.currency || "SAR",
    default_vat_rate: String(profile.default_vat_rate),
    zatca_qr_enabled: profile.zatca_qr_enabled === 1,
    bilingual_enabled: profile.bilingual_enabled === 1,
    invoice_prefix: profile.invoice_prefix || "INV",
    next_invoice_number: String(profile.next_invoice_number),
    default_notes_en: profile.default_notes_en ?? "",
    default_notes_ar: profile.default_notes_ar ?? "",
    is_default: profile.is_default === 1,
  };
}

export function ProfilesManager({ initialProfiles }: ProfilesManagerProps) {
  const [profiles, setProfiles] = useState<ProfileRow[]>(initialProfiles);
  const [showArchived, setShowArchived] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [form, setForm] = useState<ProfileFormState>(EMPTY_FORM);
  const [pendingLogo, setPendingLogo] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [pendingStamp, setPendingStamp] = useState<{
    file: File;
    url: string;
  } | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingAsset, setUploadingAsset] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProfileRow | null>(null);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const dialog = drawerRef.current;
    if (!dialog) return;

    if (showDrawer && !dialog.open) {
      dialog.returnValue = "";
      dialog.showModal();
      requestAnimationFrame(() => nameInputRef.current?.focus());
    } else if (!showDrawer && dialog.open) {
      dialog.close();
    }
  }, [showDrawer]);

  useEffect(() => {
    return () => {
      if (pendingLogo) URL.revokeObjectURL(pendingLogo.url);
    };
  }, [pendingLogo]);

  useEffect(() => {
    return () => {
      if (pendingStamp) URL.revokeObjectURL(pendingStamp.url);
    };
  }, [pendingStamp]);

  const setPendingLogoFile = (file: File | null) => {
    setPendingLogo(file ? { file, url: URL.createObjectURL(file) } : null);
  };

  const setPendingStampFile = (file: File | null) => {
    setPendingStamp(file ? { file, url: URL.createObjectURL(file) } : null);
  };

  const editingProfile = editingId
    ? profiles.find((p) => p.id === editingId) ?? null
    : null;

  const activeProfiles = profiles.filter((p) => p.is_archived === 0);
  const archivedProfiles = profiles.filter((p) => p.is_archived === 1);
  const displayedProfiles = showArchived ? profiles : activeProfiles;

  const refreshProfiles = async () => {
    const res = await fetch("/api/profiles?includeArchived=true", {
      cache: "no-store",
    });
    if (res.ok) {
      const data = await res.json();
      setProfiles(data.profiles);
    }
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, is_default: activeProfiles.length === 0 });
    setPendingLogoFile(null);
    setPendingStampFile(null);
    setFieldErrors({});
    setErrorMessage(null);
    setShowDrawer(true);
  };

  const openEditForm = (profile: ProfileRow) => {
    setEditingId(profile.id);
    setForm(profileToForm(profile));
    setPendingLogoFile(null);
    setPendingStampFile(null);
    setFieldErrors({});
    setErrorMessage(null);
    setShowDrawer(true);
  };

  const closeForm = () => {
    setShowDrawer(false);
    setEditingId(null);
    setPendingLogoFile(null);
    setPendingStampFile(null);
    setFieldErrors({});
    setErrorMessage(null);
  };

  const updateField = <K extends keyof ProfileFormState>(
    key: K,
    value: ProfileFormState[K]
  ) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
  };

  const uploadAsset = async (
    profileId: string,
    kind: "logo" | "stamp",
    file: File
  ) => {
    const fd = new FormData();
    fd.append("kind", kind);
    fd.append("file", file);

    const res = await fetch(`/api/profiles/${profileId}/asset`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Failed to upload ${kind}`);
    }
    return data.profile as ProfileRow;
  };

  const handleImmediateAssetUpload = async (
    kind: "logo" | "stamp",
    file: File | null
  ) => {
    if (!file) return;
    if (!editingId) {
      if (kind === "logo") setPendingLogoFile(file);
      else setPendingStampFile(file);
      return;
    }

    setUploadingAsset(kind);
    setErrorMessage(null);
    try {
      await uploadAsset(editingId, kind, file);
      await refreshProfiles();
      setStatusMessage(
        `${kind === "logo" ? "Logo" : "Stamp"} uploaded successfully.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload image."
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleRemoveAsset = async (kind: "logo" | "stamp") => {
    if (!editingId) {
      if (kind === "logo") setPendingLogoFile(null);
      else setPendingStampFile(null);
      return;
    }

    setUploadingAsset(kind);
    setErrorMessage(null);
    try {
      const res = await fetch(`/api/profiles/${editingId}/asset?kind=${kind}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to remove image.");
      }
      await refreshProfiles();
      setStatusMessage(`${kind === "logo" ? "Logo" : "Stamp"} removed.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to remove image."
      );
    } finally {
      setUploadingAsset(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setFieldErrors({});

    try {
      const payload = {
        ...form,
        default_vat_rate: Number(form.default_vat_rate),
        next_invoice_number: Number(form.next_invoice_number),
      };

      const url = editingId ? `/api/profiles/${editingId}` : "/api/profiles";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.fieldErrors) {
          setFieldErrors(data.fieldErrors);
          const firstKey = Object.keys(data.fieldErrors)[0];
          const firstEl = formRef.current?.querySelector<HTMLElement>(
            `[name="${firstKey}"]`
          );
          firstEl?.focus();
        }
        setErrorMessage(data.error || "Please check the highlighted fields.");
        return;
      }

      const savedProfile = data.profile as ProfileRow;

      if (!editingId) {
        setEditingId(savedProfile.id);
      }

      if (!editingId && pendingLogo) {
        await uploadAsset(savedProfile.id, "logo", pendingLogo.file);
        setPendingLogoFile(null);
      }
      if (!editingId && pendingStamp) {
        await uploadAsset(savedProfile.id, "stamp", pendingStamp.file);
        setPendingStampFile(null);
      }

      await refreshProfiles();
      setStatusMessage(
        editingId
          ? `Updated profile "${savedProfile.name_en}".`
          : `Created profile "${savedProfile.name_en}".`
      );
      closeForm();
    } catch (err) {
      await refreshProfiles();
      setErrorMessage(
        err instanceof Error
          ? `${err.message} (Your profile details were saved—fix the image and click Save Changes.)`
          : "Failed to save profile."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (profile: ProfileRow) => {
    setErrorMessage(null);
    const res = await fetch(`/api/profiles/${profile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_default" }),
    });
    if (res.ok) {
      await refreshProfiles();
      setStatusMessage(`"${profile.name_en}" is now the default profile.`);
    }
  };

  const handleToggleArchive = async (profile: ProfileRow) => {
    setErrorMessage(null);
    const action = profile.is_archived === 1 ? "unarchive" : "archive";
    const res = await fetch(`/api/profiles/${profile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) {
      await refreshProfiles();
      setStatusMessage(
        action === "archive"
          ? `Archived profile "${profile.name_en}".`
          : `Restored profile "${profile.name_en}".`
      );
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setErrorMessage(null);

    const res = await fetch(`/api/profiles/${target.id}`, {
      method: "DELETE",
    });
    const data = await res.json();

    if (!res.ok) {
      setErrorMessage(data.error || "Failed to delete profile.");
      return;
    }

    if (editingId === target.id) {
      closeForm();
    }
    await refreshProfiles();
    setStatusMessage(`Deleted profile "${target.name_en}".`);
  };

  const logoPreviewSrc = editingProfile?.logo_path
    ? `/api/assets/${editingProfile.logo_path}`
    : (pendingLogo?.url ?? null);
  const stampPreviewSrc = editingProfile?.stamp_path
    ? `/api/assets/${editingProfile.stamp_path}`
    : (pendingStamp?.url ?? null);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#121417]">
            Business Profiles
          </h1>
          <p className="mt-1 text-sm text-[#5c6066]">
            Companies and branches with separate logos, CR/VAT details, and
            invoice sequences.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {archivedProfiles.length > 0 && (
            <button
              type="button"
              onClick={() => setShowArchived((prev) => !prev)}
              className="min-h-9 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
            >
              {showArchived
                ? "Hide Archived"
                : `Archived (${archivedProfiles.length})`}
            </button>
          )}
          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14171a] px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#262b30]"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>New Profile</span>
          </button>
        </div>
      </header>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-white px-4 py-2.5 text-sm text-[#121417]"
        >
          <span className="flex items-center gap-2">
            <Check className="size-4 text-[#166534]" aria-hidden="true" />
            {statusMessage}
          </span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label="Dismiss status message"
            className="rounded p-1 text-[#64686e] hover:bg-black/5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {errorMessage && !showDrawer && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      {/* Profiles List / Grid */}
      {displayedProfiles.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 bg-white p-10 text-center">
          <Building2
            className="mx-auto size-7 text-[#878b92]"
            aria-hidden="true"
          />
          <p className="mt-2.5 text-sm font-medium text-[#121417]">
            No business profiles yet
          </p>
          <p className="mt-1 text-xs text-[#5c6066]">
            Add your company name, logo, address, and CR/VAT numbers to start
            issuing invoices.
          </p>
          <button
            type="button"
            onClick={openCreateForm}
            className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14171a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262b30]"
          >
            <Plus className="size-3.5" aria-hidden="true" />
            <span>Create Business Profile</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-black/[0.07] overflow-hidden rounded-xl border border-black/[0.09] bg-white">
          {displayedProfiles.map((profile) => (
            <article
              key={profile.id}
              className={`flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center ${
                profile.is_archived === 1 ? "opacity-60" : ""
              }`}
            >
              <div className="flex min-w-0 items-start gap-4">
                <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/[0.08] bg-[#faf9f6]">
                  {profile.logo_path ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={`/api/assets/${profile.logo_path}`}
                      alt={`${profile.name_en} logo`}
                      className="max-h-full max-w-full object-contain p-1"
                    />
                  ) : (
                    <Building2
                      className="size-5 text-[#878b92]"
                      aria-hidden="true"
                    />
                  )}
                </div>

                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-[#121417]">
                      {profile.name_en}
                    </h2>
                    {profile.is_default === 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-black/[0.06] px-1.5 py-0.5 text-[11px] font-medium text-[#121417]">
                        <Star
                          className="size-2.5 fill-current"
                          aria-hidden="true"
                        />
                        Default
                      </span>
                    )}
                    {profile.is_archived === 1 && (
                      <span className="rounded bg-black/[0.05] px-1.5 py-0.5 text-[11px] font-medium text-[#64686e]">
                        Archived
                      </span>
                    )}
                    {profile.zatca_qr_enabled === 1 && (
                      <span className="inline-flex items-center gap-1 rounded bg-[#f5f4f0] px-1.5 py-0.5 text-[11px] font-medium text-[#5c6066]">
                        <QrCode className="size-3" aria-hidden="true" />
                        ZATCA QR
                      </span>
                    )}
                  </div>

                  {profile.name_ar && (
                    <p dir="rtl" className="text-xs font-medium text-[#5c6066]">
                      {profile.name_ar}
                    </p>
                  )}

                  <div className="flex flex-wrap gap-x-4 gap-y-1 pt-0.5 text-xs text-[#64686e]">
                    <span>
                      CR:{" "}
                      <span className="font-mono text-[#121417]">
                        {profile.cr_number || "—"}
                      </span>
                    </span>
                    <span>
                      VAT:{" "}
                      <span className="font-mono text-[#121417]">
                        {profile.vat_number || "—"}
                      </span>
                    </span>
                    <span>
                      Next:{" "}
                      <span className="font-mono text-[#121417]">
                        {profile.invoice_prefix}-
                        {String(profile.next_invoice_number).padStart(4, "0")}
                      </span>
                    </span>
                    <span>
                      {profile.currency} • {profile.default_vat_rate}% VAT
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-1.5">
                {profile.is_archived === 0 && (
                  <Link
                    href={`/invoices/new?profileId=${profile.id}`}
                    className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-black/10 bg-[#faf9f6] px-2.5 py-1 text-xs font-medium text-[#121417] no-underline hover:bg-[#f0eee9]"
                  >
                    <FilePlus2 className="size-3.5" aria-hidden="true" />
                    <span>New Invoice</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => openEditForm(profile)}
                  className="inline-flex min-h-8 items-center gap-1 rounded-md border border-black/10 bg-white px-2.5 py-1 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
                >
                  <Pencil className="size-3.5" aria-hidden="true" />
                  <span>Edit</span>
                </button>
                <RowActionMenu
                  label={`Actions for ${profile.name_en}`}
                  actions={[
                    ...(profile.is_archived === 0 && profile.is_default === 0
                      ? [
                          {
                            label: "Set as default",
                            onSelect: () => void handleSetDefault(profile),
                            icon: (
                              <Star className="size-3.5" aria-hidden="true" />
                            ),
                          },
                        ]
                      : []),
                    {
                      label:
                        profile.is_archived === 1 ? "Restore" : "Archive",
                      onSelect: () => void handleToggleArchive(profile),
                      icon:
                        profile.is_archived === 1 ? (
                          <ArchiveRestore
                            className="size-3.5"
                            aria-hidden="true"
                          />
                        ) : (
                          <Archive className="size-3.5" aria-hidden="true" />
                        ),
                    },
                    {
                      label: "Delete",
                      danger: true,
                      onSelect: () => setDeleteTarget(profile),
                      icon: <Trash2 className="size-3.5" aria-hidden="true" />,
                    },
                  ]}
                />
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Right-Side Slide-Over Drawer for Create / Edit Profile */}
      <dialog
        ref={drawerRef}
        className="sheet-drawer"
        aria-labelledby="profile-drawer-title"
        onClose={closeForm}
        onClick={(e) => {
          if (e.target === drawerRef.current) closeForm();
        }}
      >
        <div className="flex items-center justify-between border-b border-black/[0.08] px-6 py-4">
          <h1
            id="profile-drawer-title"
            className="text-base font-semibold text-[#121417]"
          >
            {editingId ? "Edit Business Profile" : "New Business Profile"}
          </h1>
          <button
            type="button"
            onClick={closeForm}
            aria-label="Close drawer"
            className="inline-flex size-8 items-center justify-center rounded-md text-[#5c6066] hover:bg-black/5"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <form
          ref={formRef}
          onSubmit={handleSubmit}
          aria-labelledby="profile-drawer-title"
          className="flex flex-1 flex-col overflow-hidden"
          noValidate
        >
          <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
            {errorMessage && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                {errorMessage}
              </div>
            )}

            {/* Business Identity */}
            <fieldset className="space-y-3.5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Business Identity
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-name-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Business Name (English) *
                  </label>
                  <input
                    ref={nameInputRef}
                    id="profile-name-en"
                    name="name_en"
                    type="text"
                    required
                    autoComplete="organization"
                    value={form.name_en}
                    onChange={(e) => updateField("name_en", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name_en)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    placeholder="Acme Trading Co."
                  />
                  {fieldErrors.name_en && (
                    <p className="text-xs text-red-700">
                      {fieldErrors.name_en[0]}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-name-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Business Name (Arabic — optional)
                  </label>
                  <input
                    id="profile-name-ar"
                    name="name_ar"
                    type="text"
                    dir="rtl"
                    value={form.name_ar}
                    onChange={(e) => updateField("name_ar", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name_ar)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    placeholder="شركة أكمي للتجارة"
                  />
                  {fieldErrors.name_ar && (
                    <p className="text-xs text-red-700">
                      {fieldErrors.name_ar[0]}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-email"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Email
                  </label>
                  <input
                    id="profile-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={form.email}
                    onChange={(e) => updateField("email", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.email)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-red-700">
                      {fieldErrors.email[0]}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-phone"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Phone
                  </label>
                  <input
                    id="profile-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor="profile-website"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Website
                  </label>
                  <input
                    id="profile-website"
                    name="website"
                    type="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={form.website}
                    onChange={(e) => updateField("website", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    placeholder="https://company.com"
                  />
                </div>
              </div>
            </fieldset>

            {/* Registration & VAT */}
            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Registration &amp; Tax
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-cr"
                    className="text-xs font-medium text-[#121417]"
                  >
                    CR Number
                  </label>
                  <input
                    id="profile-cr"
                    name="cr_number"
                    type="text"
                    inputMode="numeric"
                    value={form.cr_number}
                    onChange={(e) => updateField("cr_number", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                    placeholder="1010XXXXXX"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-vat"
                    className="text-xs font-medium text-[#121417]"
                  >
                    VAT Number (15 digits)
                  </label>
                  <input
                    id="profile-vat"
                    name="vat_number"
                    type="text"
                    inputMode="numeric"
                    maxLength={15}
                    value={form.vat_number}
                    onChange={(e) => updateField("vat_number", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.vat_number)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                    placeholder="300000000000003"
                  />
                  {fieldErrors.vat_number && (
                    <p className="text-xs text-red-700">
                      {fieldErrors.vat_number[0]}
                    </p>
                  )}
                </div>
              </div>
            </fieldset>

            {/* Address */}
            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Address
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-address-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (English)
                  </label>
                  <textarea
                    id="profile-address-en"
                    name="address_en"
                    rows={2}
                    value={form.address_en}
                    onChange={(e) => updateField("address_en", e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-address-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (Arabic — optional)
                  </label>
                  <textarea
                    id="profile-address-ar"
                    name="address_ar"
                    rows={2}
                    dir="rtl"
                    value={form.address_ar}
                    onChange={(e) => updateField("address_ar", e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-city"
                    className="text-xs font-medium text-[#121417]"
                  >
                    City
                  </label>
                  <input
                    id="profile-city"
                    name="city"
                    type="text"
                    value={form.city}
                    onChange={(e) => updateField("city", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="profile-postal"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Postal Code
                    </label>
                    <input
                      id="profile-postal"
                      name="postal_code"
                      type="text"
                      inputMode="numeric"
                      value={form.postal_code}
                      onChange={(e) =>
                        updateField("postal_code", e.target.value)
                      }
                      className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="profile-country"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Country
                    </label>
                    <input
                      id="profile-country"
                      name="country"
                      type="text"
                      value={form.country}
                      onChange={(e) => updateField("country", e.target.value)}
                      className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    />
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Logo & Stamp */}
            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Logo &amp; Stamp
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="rounded-lg border border-black/[0.08] bg-[#faf9f6] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#121417]">
                      Company Logo
                    </span>
                    {logoPreviewSrc && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveAsset("logo")}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/[0.08] bg-white">
                      {logoPreviewSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={logoPreviewSrc}
                          alt="Company logo preview"
                          className="max-h-full max-w-full object-contain p-1"
                        />
                      ) : (
                        <ImageIcon
                          className="size-5 text-[#878b92]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="profile-logo-upload"
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-black/15 bg-white px-2.5 py-1 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
                      >
                        <Upload className="size-3.5" aria-hidden="true" />
                        <span>
                          {uploadingAsset === "logo"
                            ? "Uploading..."
                            : "Choose Logo"}
                        </span>
                      </label>
                      <input
                        id="profile-logo-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) =>
                          void handleImmediateAssetUpload(
                            "logo",
                            e.target.files?.[0] ?? null
                          )
                        }
                      />
                      <p className="mt-1 truncate text-[11px] text-[#64686e]">
                        {pendingLogo
                          ? pendingLogo.file.name
                          : "PNG, JPG, WebP (max 5 MB)"}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-black/[0.08] bg-[#faf9f6] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#121417]">
                      Stamp / Signature
                    </span>
                    {stampPreviewSrc && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveAsset("stamp")}
                        className="text-xs font-medium text-red-700 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-3">
                    <div className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-black/[0.08] bg-white">
                      {stampPreviewSrc ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={stampPreviewSrc}
                          alt="Company stamp preview"
                          className="max-h-full max-w-full object-contain p-1"
                        />
                      ) : (
                        <ImageIcon
                          className="size-5 text-[#878b92]"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor="profile-stamp-upload"
                        className="inline-flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md border border-black/15 bg-white px-2.5 py-1 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
                      >
                        <Upload className="size-3.5" aria-hidden="true" />
                        <span>
                          {uploadingAsset === "stamp"
                            ? "Uploading..."
                            : "Choose Stamp"}
                        </span>
                      </label>
                      <input
                        id="profile-stamp-upload"
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) =>
                          void handleImmediateAssetUpload(
                            "stamp",
                            e.target.files?.[0] ?? null
                          )
                        }
                      />
                      <p className="mt-1 truncate text-[11px] text-[#64686e]">
                        {pendingStamp
                          ? pendingStamp.file.name
                          : "Transparent PNG works best"}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </fieldset>

            {/* Bank Details */}
            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Bank Details
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-bank-name"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Bank Name
                  </label>
                  <input
                    id="profile-bank-name"
                    name="bank_name"
                    type="text"
                    value={form.bank_name}
                    onChange={(e) => updateField("bank_name", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-bank-account"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Account Name
                  </label>
                  <input
                    id="profile-bank-account"
                    name="bank_account_name"
                    type="text"
                    value={form.bank_account_name}
                    onChange={(e) =>
                      updateField("bank_account_name", e.target.value)
                    }
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-iban"
                    className="text-xs font-medium text-[#121417]"
                  >
                    IBAN
                  </label>
                  <input
                    id="profile-iban"
                    name="iban"
                    type="text"
                    value={form.iban}
                    onChange={(e) => updateField("iban", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                  />
                </div>
              </div>
            </fieldset>

            {/* Invoice Defaults */}
            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Invoice &amp; ZATCA Defaults
              </legend>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-currency"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Currency
                  </label>
                  <input
                    id="profile-currency"
                    name="currency"
                    type="text"
                    maxLength={6}
                    value={form.currency}
                    onChange={(e) =>
                      updateField("currency", e.target.value.toUpperCase())
                    }
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-vat-rate"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Default VAT %
                  </label>
                  <input
                    id="profile-vat-rate"
                    name="default_vat_rate"
                    type="text"
                    inputMode="decimal"
                    value={form.default_vat_rate}
                    onChange={(e) =>
                      updateField("default_vat_rate", e.target.value)
                    }
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-prefix"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Prefix
                  </label>
                  <input
                    id="profile-prefix"
                    name="invoice_prefix"
                    type="text"
                    required
                    value={form.invoice_prefix}
                    onChange={(e) =>
                      updateField("invoice_prefix", e.target.value)
                    }
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-next-num"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Next #
                  </label>
                  <input
                    id="profile-next-num"
                    name="next_invoice_number"
                    type="text"
                    inputMode="numeric"
                    value={form.next_invoice_number}
                    onChange={(e) =>
                      updateField("next_invoice_number", e.target.value)
                    }
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                  />
                </div>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-notes-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Default Notes (English)
                  </label>
                  <textarea
                    id="profile-notes-en"
                    name="default_notes_en"
                    rows={2}
                    value={form.default_notes_en}
                    onChange={(e) =>
                      updateField("default_notes_en", e.target.value)
                    }
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="profile-notes-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Default Notes (Arabic — optional)
                  </label>
                  <textarea
                    id="profile-notes-ar"
                    name="default_notes_ar"
                    rows={2}
                    dir="rtl"
                    value={form.default_notes_ar}
                    onChange={(e) =>
                      updateField("default_notes_ar", e.target.value)
                    }
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-medium text-[#121417]">
                  <input
                    id="profile-zatca-qr"
                    name="zatca_qr_enabled"
                    type="checkbox"
                    checked={form.zatca_qr_enabled}
                    onChange={(e) =>
                      updateField("zatca_qr_enabled", e.target.checked)
                    }
                    className="size-4"
                  />
                  Enable ZATCA Phase 1 QR by default
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[#121417]">
                  <input
                    id="profile-bilingual"
                    name="bilingual_enabled"
                    type="checkbox"
                    checked={form.bilingual_enabled}
                    onChange={(e) =>
                      updateField("bilingual_enabled", e.target.checked)
                    }
                    className="size-4"
                  />
                  Bilingual invoices (EN + AR) by default
                </label>

                <label className="flex items-center gap-2 text-xs font-medium text-[#121417]">
                  <input
                    id="profile-is-default"
                    name="is_default"
                    type="checkbox"
                    checked={form.is_default}
                    disabled={editingProfile?.is_default === 1}
                    onChange={(e) =>
                      updateField("is_default", e.target.checked)
                    }
                    className="size-4"
                  />
                  Set as default profile
                </label>
              </div>
            </fieldset>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-black/[0.08] bg-[#faf9f6] px-6 py-4">
            <button
              type="button"
              onClick={closeForm}
              className="min-h-9 rounded-lg border border-black/15 bg-white px-4 py-1.5 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="min-h-9 rounded-lg bg-[#14171a] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#262b30] disabled:opacity-60"
            >
              {isSaving
                ? "Saving..."
                : editingId
                  ? "Save Changes"
                  : "Create Profile"}
            </button>
          </div>
        </form>
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Business Profile?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name_en}" and its uploaded logo/stamp? Profiles with saved invoices cannot be deleted (archive them instead).`
            : ""
        }
        confirmLabel="Delete Profile"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
