"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  FilePlus2,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type { ProfileRow } from "@/lib/db/schema";
import type { ClientWithProfile } from "@/lib/db/clients";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { RowActionMenu } from "@/components/RowActionMenu";

interface ClientsManagerProps {
  initialClients: ClientWithProfile[];
  profiles: ProfileRow[];
}

interface ClientFormState {
  profile_id: string;
  name_en: string;
  name_ar: string;
  cr_number: string;
  vat_number: string;
  email: string;
  phone: string;
  address_en: string;
  address_ar: string;
  city: string;
  postal_code: string;
  country: string;
  notes: string;
}

const EMPTY_CLIENT_FORM: ClientFormState = {
  profile_id: "",
  name_en: "",
  name_ar: "",
  cr_number: "",
  vat_number: "",
  email: "",
  phone: "",
  address_en: "",
  address_ar: "",
  city: "",
  postal_code: "",
  country: "Saudi Arabia",
  notes: "",
};

function clientToForm(client: ClientWithProfile): ClientFormState {
  return {
    profile_id: client.profile_id ?? "",
    name_en: client.name_en,
    name_ar: client.name_ar ?? "",
    cr_number: client.cr_number ?? "",
    vat_number: client.vat_number ?? "",
    email: client.email ?? "",
    phone: client.phone ?? "",
    address_en: client.address_en ?? "",
    address_ar: client.address_ar ?? "",
    city: client.city ?? "",
    postal_code: client.postal_code ?? "",
    country: client.country || "Saudi Arabia",
    notes: client.notes ?? "",
  };
}

export function ClientsManager({
  initialClients,
  profiles,
}: ClientsManagerProps) {
  const [clients, setClients] = useState<ClientWithProfile[]>(initialClients);
  const [searchQuery, setSearchQuery] = useState("");
  const [profileFilter, setProfileFilter] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [form, setForm] = useState<ClientFormState>(EMPTY_CLIENT_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ClientWithProfile | null>(
    null
  );
  const drawerRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const didMountRef = useRef(false);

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

  const fetchClients = async (search = searchQuery, profileId = profileFilter) => {
    setIsSearching(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (profileId && profileId !== "all") params.set("profileId", profileId);

      const res = await fetch(`/api/clients?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json();
        setClients(data.clients);
      }
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    const timer = setTimeout(() => {
      void fetchClients(searchQuery, profileFilter);
    }, 200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery, profileFilter]);

  const handleResetFilters = () => {
    setSearchQuery("");
    setProfileFilter("all");
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_CLIENT_FORM);
    setFieldErrors({});
    setErrorMessage(null);
    setShowDrawer(true);
  };

  const openEditForm = (client: ClientWithProfile) => {
    setEditingId(client.id);
    setForm(clientToForm(client));
    setFieldErrors({});
    setErrorMessage(null);
    setShowDrawer(true);
  };

  const closeForm = () => {
    setShowDrawer(false);
    setEditingId(null);
    setFieldErrors({});
    setErrorMessage(null);
  };

  const updateField = <K extends keyof ClientFormState>(
    key: K,
    value: ClientFormState[K]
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

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setFieldErrors({});

    try {
      const url = editingId ? `/api/clients/${editingId}` : "/api/clients";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          profile_id: form.profile_id || null,
        }),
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

      await fetchClients();
      setStatusMessage(
        editingId
          ? `Updated client "${data.client.name_en}".`
          : `Added client "${data.client.name_en}".`
      );
      closeForm();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save client."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    setErrorMessage(null);

    const res = await fetch(`/api/clients/${target.id}`, {
      method: "DELETE",
    });

    if (!res.ok) {
      const data = await res.json();
      setErrorMessage(data.error || "Failed to delete client.");
      return;
    }

    if (editingId === target.id) {
      closeForm();
    }
    await fetchClients();
    setStatusMessage(`Deleted client "${target.name_en}".`);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#121417]">
            Client Directory
          </h1>
          <p className="mt-1 text-sm text-[#5c6066]">
            {clients.length} {clients.length === 1 ? "client" : "clients"}
            {isSearching ? " • updating…" : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="inline-flex min-h-9 items-center gap-1.5 self-start rounded-lg bg-[#14171a] px-3.5 py-2 text-[13px] font-semibold text-white transition hover:bg-[#262b30] sm:self-auto"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>New Client</span>
        </button>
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

      {/* Search & Filter Toolbar */}
      <search className="rounded-xl border border-black/[0.09] bg-white p-3.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchClients();
          }}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <div className="relative flex flex-1 items-center">
            <Search
              className="pointer-events-none absolute left-3 size-3.5 text-[#878b92]"
              aria-hidden="true"
            />
            <label htmlFor="client-search" className="sr-only">
              Search clients
            </label>
            <input
              id="client-search"
              name="search"
              type="search"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name (EN/AR), VAT, CR, email, or phone..."
              className="min-h-9 w-full rounded-lg border border-black/10 bg-[#faf9f6] py-1.5 pl-8 pr-3 text-[13px] text-[#121417] placeholder:text-[#878b92]"
            />
          </div>

          <div className="sm:w-52">
            <label htmlFor="client-profile-filter" className="sr-only">
              Filter by profile scope
            </label>
            <select
              id="client-profile-filter"
              name="profileId"
              value={profileFilter}
              onChange={(e) => setProfileFilter(e.target.value)}
              className="min-h-9 w-full rounded-lg border border-black/10 bg-[#faf9f6] px-2.5 py-1.5 text-[13px] text-[#121417]"
            >
              <option value="all">All Clients</option>
              <option value="shared">Shared (All Profiles)</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name_en}
                </option>
              ))}
            </select>
          </div>

          {(searchQuery || profileFilter !== "all") && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="min-h-9 rounded-lg border border-black/10 bg-white px-3 py-1.5 text-xs font-medium text-[#5c6066] hover:bg-[#f5f4f0] hover:text-[#121417]"
            >
              Reset
            </button>
          )}
        </form>
      </search>

      {/* Client Table */}
      {clients.length === 0 ? (
        <div className="rounded-xl border border-dashed border-black/15 bg-white p-10 text-center">
          <Users
            className="mx-auto size-7 text-[#878b92]"
            aria-hidden="true"
          />
          <p className="mt-2.5 text-sm font-medium text-[#5c6066]">
            {searchQuery || profileFilter !== "all"
              ? "No clients match your search."
              : "No clients yet. Add your first customer to auto-fill invoices."}
          </p>
          {!searchQuery && profileFilter === "all" && (
            <button
              type="button"
              onClick={openCreateForm}
              className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-[#14171a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262b30]"
            >
              <Plus className="size-3.5" aria-hidden="true" />
              <span>Add Client</span>
            </button>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-black/[0.09] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead>
                <tr className="border-b border-black/[0.08] bg-[#faf9f6] text-[11px] font-medium uppercase tracking-wider text-[#64686e]">
                  <th className="px-4 py-2.5">Client</th>
                  <th className="px-4 py-2.5">CR / VAT</th>
                  <th className="px-4 py-2.5">Contact</th>
                  <th className="px-4 py-2.5">Scope</th>
                  <th className="px-4 py-2.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/[0.06]">
                {clients.map((client) => (
                  <tr key={client.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3 align-top">
                      <div className="font-semibold text-[#121417]">
                        {client.name_en}
                      </div>
                      {client.name_ar && (
                        <div dir="rtl" className="text-xs text-[#5c6066]">
                          {client.name_ar}
                        </div>
                      )}
                      {client.city && (
                        <div className="mt-0.5 text-[11px] text-[#878b92]">
                          {[client.city, client.country]
                            .filter(Boolean)
                            .join(", ")}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top font-mono text-xs text-[#5c6066]">
                      <div>CR: {client.cr_number || "—"}</div>
                      <div>VAT: {client.vat_number || "—"}</div>
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-[#5c6066]">
                      <div>{client.email || "—"}</div>
                      <div className="text-[#878b92]">
                        {client.phone || "—"}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <span className="inline-flex rounded bg-[#f5f4f0] px-2 py-0.5 text-[11px] font-medium text-[#5c6066]">
                        {client.profile_name_en ?? "Shared"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <RowActionMenu
                        label={`Actions for ${client.name_en}`}
                        actions={[
                          {
                            label: "Create invoice",
                            href: client.profile_id
                              ? `/invoices/new?profileId=${client.profile_id}&clientId=${client.id}`
                              : `/invoices/new?clientId=${client.id}`,
                            icon: (
                              <FilePlus2
                                className="size-3.5"
                                aria-hidden="true"
                              />
                            ),
                          },
                          {
                            label: "Edit",
                            onSelect: () => openEditForm(client),
                            icon: (
                              <Pencil className="size-3.5" aria-hidden="true" />
                            ),
                          },
                          {
                            label: "Delete",
                            danger: true,
                            onSelect: () => setDeleteTarget(client),
                            icon: (
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            ),
                          },
                        ]}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Right-Side Slide-Over Drawer for Create / Edit Client */}
      <dialog
        ref={drawerRef}
        className="sheet-drawer"
        aria-labelledby="client-drawer-title"
        onClose={closeForm}
        onClick={(e) => {
          if (e.target === drawerRef.current) closeForm();
        }}
      >
        <div className="flex items-center justify-between border-b border-black/[0.08] px-6 py-4">
          <h1
            id="client-drawer-title"
            className="text-base font-semibold text-[#121417]"
          >
            {editingId ? "Edit Client" : "New Client"}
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
          aria-labelledby="client-drawer-title"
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

            <fieldset className="space-y-3.5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Client Details
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-name-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Client Name (English) *
                  </label>
                  <input
                    ref={nameInputRef}
                    id="client-name-en"
                    name="name_en"
                    type="text"
                    required
                    value={form.name_en}
                    onChange={(e) => updateField("name_en", e.target.value)}
                    aria-invalid={Boolean(fieldErrors.name_en)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    placeholder="Horizon Logistics LLC"
                  />
                  {fieldErrors.name_en && (
                    <p className="text-xs text-red-700">
                      {fieldErrors.name_en[0]}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-name-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Client Name (Arabic — optional)
                  </label>
                  <input
                    id="client-name-ar"
                    name="name_ar"
                    type="text"
                    dir="rtl"
                    value={form.name_ar}
                    onChange={(e) => updateField("name_ar", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    placeholder="شركة الأفق للخدمات اللوجستية"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-cr"
                    className="text-xs font-medium text-[#121417]"
                  >
                    CR Number
                  </label>
                  <input
                    id="client-cr"
                    name="cr_number"
                    type="text"
                    inputMode="numeric"
                    value={form.cr_number}
                    onChange={(e) => updateField("cr_number", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 font-mono text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-vat"
                    className="text-xs font-medium text-[#121417]"
                  >
                    VAT Number (15 digits)
                  </label>
                  <input
                    id="client-vat"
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

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-email"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Email
                  </label>
                  <input
                    id="client-email"
                    name="email"
                    type="email"
                    autoComplete="email"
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
                    htmlFor="client-phone"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Phone
                  </label>
                  <input
                    id="client-phone"
                    name="phone"
                    type="tel"
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => updateField("phone", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
              </div>
            </fieldset>

            <fieldset className="space-y-3.5 border-t border-black/[0.07] pt-5">
              <legend className="text-xs font-semibold uppercase tracking-wider text-[#64686e]">
                Address &amp; Scope
              </legend>
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-address-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (English)
                  </label>
                  <textarea
                    id="client-address-en"
                    name="address_en"
                    rows={2}
                    value={form.address_en}
                    onChange={(e) => updateField("address_en", e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="client-address-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (Arabic — optional)
                  </label>
                  <textarea
                    id="client-address-ar"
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
                    htmlFor="client-city"
                    className="text-xs font-medium text-[#121417]"
                  >
                    City
                  </label>
                  <input
                    id="client-city"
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
                      htmlFor="client-postal"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Postal Code
                    </label>
                    <input
                      id="client-postal"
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
                      htmlFor="client-country"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Country
                    </label>
                    <input
                      id="client-country"
                      name="country"
                      type="text"
                      value={form.country}
                      onChange={(e) => updateField("country", e.target.value)}
                      className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                    />
                  </div>
                </div>

                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor="client-profile-id"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Assign to Business Profile
                  </label>
                  <select
                    id="client-profile-id"
                    name="profile_id"
                    value={form.profile_id}
                    onChange={(e) => updateField("profile_id", e.target.value)}
                    className="min-h-10 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  >
                    <option value="">Shared across all profiles</option>
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name_en}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor="client-notes"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Internal Notes
                  </label>
                  <textarea
                    id="client-notes"
                    name="notes"
                    rows={2}
                    value={form.notes}
                    onChange={(e) => updateField("notes", e.target.value)}
                    className="rounded-lg border border-black/15 bg-white px-3 py-1.5 text-sm text-[#121417]"
                  />
                </div>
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
                  : "Add Client"}
            </button>
          </div>
        </form>
      </dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Client?"
        description={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name_en}" from your client directory? Any existing invoices will keep their saved buyer details.`
            : ""
        }
        confirmLabel="Delete Client"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
