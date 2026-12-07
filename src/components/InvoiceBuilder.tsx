"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Plus,
  QrCode,
  Save,
  Trash2,
  UserPlus,
} from "lucide-react";
import type {
  InvoiceItemRow,
  InvoiceRow,
  InvoiceStatus,
  InvoiceType,
  LanguageMode,
  ProfileRow,
} from "@/lib/db/schema";
import type { ClientWithProfile } from "@/lib/db/clients";
import {
  calculateInvoiceTotals,
  formatInvoiceNumber,
  getLocalDateString,
  getQuantityColumnLabels,
  QUANTITY_LABEL_OPTIONS,
  type QuantityLabelMode,
} from "@/lib/invoice-math";
import { MoneyAmount } from "@/components/MoneyAmount";
import { encodeZatcaPhase1Tlv } from "@/lib/zatca";
import {
  InvoicePreview,
  type InvoicePreviewData,
} from "@/components/InvoicePreview";

interface InvoiceBuilderProps {
  profiles: ProfileRow[];
  clients: ClientWithProfile[];
  initialProfileId?: string;
  initialClientId?: string;
  existingInvoice?: InvoiceRow;
  existingItems?: InvoiceItemRow[];
}

interface LineItemForm {
  key: string;
  description_en: string;
  description_ar: string;
  quantity: string;
  unit_price: string;
  discount: string;
  vat_rate: string;
}

function makeEmptyItem(defaultVatRate: number): LineItemForm {
  return {
    key:
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2),
    description_en: "",
    description_ar: "",
    quantity: "1",
    unit_price: "0",
    discount: "0",
    vat_rate: String(defaultVatRate),
  };
}

function formatClientAddress(client: ClientWithProfile): string {
  return [client.address_en, client.city, client.postal_code, client.country]
    .filter(Boolean)
    .join(", ");
}

export function InvoiceBuilder({
  profiles,
  clients: initialClients,
  initialProfileId,
  initialClientId,
  existingInvoice,
  existingItems,
}: InvoiceBuilderProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [clients, setClients] = useState<ClientWithProfile[]>(initialClients);

  const initialClient = useMemo(
    () =>
      !existingInvoice && initialClientId
        ? initialClients.find((c) => c.id === initialClientId)
        : undefined,
    [existingInvoice, initialClientId, initialClients]
  );

  const defaultProfile = useMemo(() => {
    if (existingInvoice) {
      return (
        profiles.find((p) => p.id === existingInvoice.profile_id) ?? profiles[0]
      );
    }
    if (initialProfileId && initialProfileId !== "all") {
      const requested = profiles.find((p) => p.id === initialProfileId);
      if (requested) return requested;
    }
    if (initialClient?.profile_id) {
      const clientProfile = profiles.find(
        (p) => p.id === initialClient.profile_id
      );
      if (clientProfile) return clientProfile;
    }
    return profiles.find((p) => p.is_default === 1) ?? profiles[0];
  }, [existingInvoice, initialProfileId, initialClient, profiles]);

  const [profileId, setProfileId] = useState<string>(defaultProfile?.id ?? "");
  const [clientId, setClientId] = useState<string>(
    existingInvoice?.client_id ?? initialClient?.id ?? ""
  );
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    existingInvoice?.invoice_number ??
      (defaultProfile
        ? formatInvoiceNumber(
            defaultProfile.invoice_prefix,
            defaultProfile.next_invoice_number
          )
        : "INV-0001")
  );
  const [invoiceType, setInvoiceType] = useState<InvoiceType>(
    existingInvoice?.invoice_type ?? "standard"
  );
  const [status, setStatus] = useState<InvoiceStatus>(
    existingInvoice?.status ?? "issued"
  );
  const [amountPaidInput, setAmountPaidInput] = useState<string>(
    existingInvoice ? String(existingInvoice.amount_paid) : "0"
  );
  const [issueDate, setIssueDate] = useState<string>(
    existingInvoice?.issue_date
      ? existingInvoice.issue_date.slice(0, 10)
      : getLocalDateString()
  );
  const [dueDate, setDueDate] = useState<string>(
    existingInvoice?.due_date ? existingInvoice.due_date.slice(0, 10) : ""
  );
  const [currency, setCurrency] = useState<string>(
    existingInvoice?.currency ?? defaultProfile?.currency ?? "SAR"
  );
  const [languageMode, setLanguageMode] = useState<LanguageMode>(
    existingInvoice?.language_mode ??
      (defaultProfile?.bilingual_enabled === 0 ? "en" : "bilingual")
  );
  const [zatcaQrEnabled, setZatcaQrEnabled] = useState<boolean>(
    existingInvoice
      ? existingInvoice.zatca_qr_enabled === 1
      : defaultProfile?.zatca_qr_enabled !== 0
  );
  const [isHeadless, setIsHeadless] = useState<boolean>(
    existingInvoice ? existingInvoice.is_headless === 1 : false
  );
  const [headlessTopMm, setHeadlessTopMm] = useState<string>(
    existingInvoice ? String(existingInvoice.headless_top_mm ?? 40) : "40"
  );
  const [headlessBottomMm, setHeadlessBottomMm] = useState<string>(
    existingInvoice ? String(existingInvoice.headless_bottom_mm ?? 0) : "0"
  );
  const [quantityLabel, setQuantityLabel] = useState<QuantityLabelMode>(
    existingInvoice?.quantity_label ?? "units"
  );

  // Buyer fields
  const [buyerNameEn, setBuyerNameEn] = useState(
    existingInvoice?.buyer_name_en ?? initialClient?.name_en ?? ""
  );
  const [buyerNameAr, setBuyerNameAr] = useState(
    existingInvoice?.buyer_name_ar ?? initialClient?.name_ar ?? ""
  );
  const [buyerVat, setBuyerVat] = useState(
    existingInvoice?.buyer_vat_number ?? initialClient?.vat_number ?? ""
  );
  const [buyerCr, setBuyerCr] = useState(
    existingInvoice?.buyer_cr_number ?? initialClient?.cr_number ?? ""
  );
  const [buyerAddressEn, setBuyerAddressEn] = useState(
    existingInvoice?.buyer_address_en ??
      (initialClient ? formatClientAddress(initialClient) : "")
  );
  const [buyerAddressAr, setBuyerAddressAr] = useState(
    existingInvoice?.buyer_address_ar ?? initialClient?.address_ar ?? ""
  );
  const [buyerEmail, setBuyerEmail] = useState(
    existingInvoice?.buyer_email ?? initialClient?.email ?? ""
  );
  const [buyerPhone, setBuyerPhone] = useState(
    existingInvoice?.buyer_phone ?? initialClient?.phone ?? ""
  );

  const [paymentTerms, setPaymentTerms] = useState(
    existingInvoice?.payment_terms ?? ""
  );
  const [notesEn, setNotesEn] = useState(
    existingInvoice?.notes_en ?? defaultProfile?.default_notes_en ?? ""
  );
  const [notesAr, setNotesAr] = useState(
    existingInvoice?.notes_ar ?? defaultProfile?.default_notes_ar ?? ""
  );

  const [items, setItems] = useState<LineItemForm[]>(() => {
    if (existingItems && existingItems.length > 0) {
      return existingItems.map((it) => ({
        key: it.id,
        description_en: it.description_en,
        description_ar: it.description_ar ?? "",
        quantity: String(it.quantity),
        unit_price: String(it.unit_price),
        discount: String(it.discount),
        vat_rate: String(it.vat_rate),
      }));
    }
    return [makeEmptyItem(defaultProfile?.default_vat_rate ?? 15)];
  });

  const [isDirty, setIsDirty] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [clientSavedMessage, setClientSavedMessage] = useState<string | null>(
    null
  );
  const [isSavingClient, setIsSavingClient] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty]);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  const selectedProfile = useMemo(
    () => profiles.find((p) => p.id === profileId) ?? defaultProfile,
    [profiles, profileId, defaultProfile]
  );

  const isNonVat = invoiceType === "non_vat" || invoiceType === "quotation";
  const qtyLabels = getQuantityColumnLabels(quantityLabel);
  const showEnglishFields =
    languageMode === "en" || languageMode === "bilingual";
  const showArabicFields =
    languageMode === "ar" || languageMode === "bilingual";

  const handleProfileChange = (nextProfileId: string) => {
    markDirty();
    setProfileId(nextProfileId);
    const next = profiles.find((p) => p.id === nextProfileId);
    if (!next || existingInvoice) return;

    setCurrency(next.currency);
    setInvoiceNumber(
      formatInvoiceNumber(next.invoice_prefix, next.next_invoice_number)
    );
    setZatcaQrEnabled(next.zatca_qr_enabled === 1);
    setLanguageMode(next.bilingual_enabled === 1 ? "bilingual" : "en");
    if (next.default_notes_en) setNotesEn(next.default_notes_en);
    if (next.default_notes_ar) setNotesAr(next.default_notes_ar);
    setItems((prev) =>
      prev.map((it) => ({ ...it, vat_rate: String(next.default_vat_rate) }))
    );
  };

  const handleClientSelect = (selectedClientId: string) => {
    markDirty();
    setClientId(selectedClientId);
    setClientSavedMessage(null);
    const client = clients.find((c) => c.id === selectedClientId);
    if (!client) return;

    setBuyerNameEn(client.name_en);
    setBuyerNameAr(client.name_ar ?? "");
    setBuyerVat(client.vat_number ?? "");
    setBuyerCr(client.cr_number ?? "");
    setBuyerAddressEn(formatClientAddress(client));
    setBuyerAddressAr(client.address_ar ?? "");
    setBuyerEmail(client.email ?? "");
    setBuyerPhone(client.phone ?? "");
  };

  const handleSaveBuyerToDirectory = async () => {
    const primaryName = buyerNameEn.trim() || buyerNameAr.trim();
    if (!primaryName) {
      setErrorMessage("Enter a client name before saving to the directory.");
      return;
    }

    setIsSavingClient(true);
    setErrorMessage(null);
    setClientSavedMessage(null);

    try {
      const res = await fetch("/api/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile_id: profileId || null,
          name_en: primaryName,
          name_ar: buyerNameAr.trim() || null,
          vat_number: buyerVat.trim() || null,
          cr_number: buyerCr.trim() || null,
          address_en: buyerAddressEn.trim() || null,
          address_ar: buyerAddressAr.trim() || null,
          email: buyerEmail.trim() || null,
          phone: buyerPhone.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || "Could not save client to directory.");
        return;
      }

      const savedClient = data.client as ClientWithProfile;
      setClients((prev) => [...prev, savedClient]);
      setClientId(savedClient.id);
      setClientSavedMessage(
        `Saved "${savedClient.name_en}" to Client Directory.`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Could not save client to directory."
      );
    } finally {
      setIsSavingClient(false);
    }
  };

  const updateItem = (
    key: string,
    field: keyof Omit<LineItemForm, "key">,
    value: string
  ) => {
    markDirty();
    setItems((prev) =>
      prev.map((it) => (it.key === key ? { ...it, [field]: value } : it))
    );
  };

  const addItem = () => {
    markDirty();
    setItems((prev) => [
      ...prev,
      makeEmptyItem(selectedProfile?.default_vat_rate ?? 15),
    ]);
  };

  const removeItem = (key: string) => {
    markDirty();
    setItems((prev) =>
      prev.length > 1 ? prev.filter((it) => it.key !== key) : prev
    );
  };

  const numericItems = useMemo(
    () =>
      items.map((it) => ({
        description_en: it.description_en.trim() || null,
        description_ar: it.description_ar.trim() || null,
        quantity: Number.parseFloat(it.quantity) || 0,
        unit_price: Number.parseFloat(it.unit_price) || 0,
        discount: Number.parseFloat(it.discount) || 0,
        vat_rate: Number.parseFloat(it.vat_rate) || 0,
      })),
    [items]
  );

  const totals = useMemo(
    () => calculateInvoiceTotals(numericItems, isNonVat),
    [numericItems, isNonVat]
  );

  const sellerVatValid = Boolean(
    selectedProfile?.vat_number && /^\d{15}$/.test(selectedProfile.vat_number)
  );

  const zatcaComputation = useMemo(() => {
    if (!zatcaQrEnabled || isNonVat || !selectedProfile || !sellerVatValid) {
      return { tlv: null as string | null, error: null as string | null };
    }
    try {
      const sellerName =
        languageMode === "ar" && selectedProfile.name_ar
          ? selectedProfile.name_ar
          : selectedProfile.name_en;
      const tlv = encodeZatcaPhase1Tlv({
        sellerName,
        vatNumber: selectedProfile.vat_number!,
        timestamp: `${issueDate || getLocalDateString()}T00:00:00Z`,
        invoiceTotal: totals.grand_total,
        vatTotal: totals.vat_total,
      });
      return { tlv, error: null };
    } catch (err) {
      return {
        tlv: null,
        error:
          err instanceof Error
            ? err.message
            : "Could not encode ZATCA Phase 1 QR.",
      };
    }
  }, [
    zatcaQrEnabled,
    isNonVat,
    selectedProfile,
    sellerVatValid,
    languageMode,
    issueDate,
    totals.grand_total,
    totals.vat_total,
  ]);

  const parsedAmountPaid = useMemo(() => {
    if (status === "paid") return totals.grand_total;
    if (status === "partially_paid") {
      const val = Number.parseFloat(amountPaidInput);
      return Number.isFinite(val) ? Math.max(0, val) : 0;
    }
    return 0;
  }, [status, amountPaidInput, totals.grand_total]);

  const parsedTopMm = Number.parseFloat(headlessTopMm);
  const safeHeadlessTopMm = Number.isFinite(parsedTopMm)
    ? Math.max(0, parsedTopMm)
    : 0;
  const parsedBottomMm = Number.parseFloat(headlessBottomMm);
  const safeHeadlessBottomMm = Number.isFinite(parsedBottomMm)
    ? Math.max(0, parsedBottomMm)
    : 0;

  const previewData: InvoicePreviewData = useMemo(() => {
    const bankParts: string[] = [];
    if (selectedProfile?.bank_name)
      bankParts.push(`Bank: ${selectedProfile.bank_name}`);
    if (selectedProfile?.bank_account_name)
      bankParts.push(`Account: ${selectedProfile.bank_account_name}`);
    if (selectedProfile?.iban) bankParts.push(`IBAN: ${selectedProfile.iban}`);

    const sellerAddr = selectedProfile
      ? [
          selectedProfile.address_en,
          selectedProfile.city,
          selectedProfile.postal_code,
          selectedProfile.country,
        ]
          .filter(Boolean)
          .join(", ")
      : null;

    return {
      invoice_number: invoiceNumber,
      invoice_type: invoiceType,
      status,
      issue_date: issueDate,
      due_date: dueDate || null,
      currency,
      language_mode: languageMode,
      zatca_qr_enabled: zatcaQrEnabled,
      zatca_qr_tlv: zatcaComputation.tlv,
      is_headless: isHeadless,
      headless_top_mm: safeHeadlessTopMm,
      headless_bottom_mm: safeHeadlessBottomMm,
      quantity_label: quantityLabel,
      seller_name_en: selectedProfile?.name_en ?? "",
      seller_name_ar: selectedProfile?.name_ar ?? null,
      seller_vat_number: selectedProfile?.vat_number ?? null,
      seller_cr_number: selectedProfile?.cr_number ?? null,
      seller_address_en: sellerAddr,
      seller_address_ar: selectedProfile?.address_ar ?? null,
      seller_logo_path: selectedProfile?.logo_path ?? null,
      seller_stamp_path: selectedProfile?.stamp_path ?? null,
      seller_bank_details: bankParts.length > 0 ? bankParts.join(" | ") : null,
      buyer_name_en: buyerNameEn || null,
      buyer_name_ar: buyerNameAr || null,
      buyer_vat_number: buyerVat || null,
      buyer_cr_number: buyerCr || null,
      buyer_address_en: buyerAddressEn || null,
      buyer_address_ar: buyerAddressAr || null,
      buyer_email: buyerEmail || null,
      buyer_phone: buyerPhone || null,
      subtotal: totals.subtotal,
      discount_total: totals.discount_total,
      vat_total: totals.vat_total,
      grand_total: totals.grand_total,
      amount_paid: parsedAmountPaid,
      notes_en: notesEn || null,
      notes_ar: notesAr || null,
      payment_terms: paymentTerms || null,
      items: numericItems.map((it, idx) => ({
        ...it,
        vat_rate: isNonVat ? 0 : it.vat_rate,
        vat_amount: totals.items[idx]?.vat_amount ?? 0,
        line_total: totals.items[idx]?.line_total ?? 0,
      })),
    };
  }, [
    selectedProfile,
    invoiceNumber,
    invoiceType,
    status,
    issueDate,
    dueDate,
    currency,
    languageMode,
    zatcaQrEnabled,
    zatcaComputation.tlv,
    isHeadless,
    safeHeadlessTopMm,
    safeHeadlessBottomMm,
    quantityLabel,
    buyerNameEn,
    buyerNameAr,
    buyerVat,
    buyerCr,
    buyerAddressEn,
    buyerAddressAr,
    buyerEmail,
    buyerPhone,
    totals,
    parsedAmountPaid,
    notesEn,
    notesAr,
    paymentTerms,
    numericItems,
    isNonVat,
  ]);

  const handleSave = async (targetStatus?: InvoiceStatus) => {
    setErrorMessage(null);
    setFieldErrors({});

    if (isHeadless) {
      if (!Number.isFinite(parsedTopMm) || parsedTopMm < 0 || parsedTopMm > 150) {
        setFieldErrors({
          headless_top_mm: ["Top empty space must be between 0 and 150 mm."],
        });
        setErrorMessage("Top empty space must be between 0 and 150 mm.");
        formRef.current
          ?.querySelector<HTMLElement>('[name="headless_top_mm"]')
          ?.focus();
        return;
      }
      if (
        !Number.isFinite(parsedBottomMm) ||
        parsedBottomMm < 0 ||
        parsedBottomMm > 150
      ) {
        setFieldErrors({
          headless_bottom_mm: [
            "Bottom empty space must be between 0 and 150 mm.",
          ],
        });
        setErrorMessage("Bottom empty space must be between 0 and 150 mm.");
        formRef.current
          ?.querySelector<HTMLElement>('[name="headless_bottom_mm"]')
          ?.focus();
        return;
      }
      if (parsedTopMm + parsedBottomMm > 220) {
        setFieldErrors({
          headless_top_mm: [
            "Combined top and bottom empty space cannot exceed 220 mm on an A4 sheet.",
          ],
        });
        setErrorMessage(
          "Combined top and bottom empty space cannot exceed 220 mm on an A4 sheet."
        );
        formRef.current
          ?.querySelector<HTMLElement>('[name="headless_top_mm"]')
          ?.focus();
        return;
      }
    }

    if (languageMode === "ar") {
      if (!buyerNameAr.trim()) {
        setFieldErrors({
          buyer_name_ar: [
            "Client name (Arabic) is required for Arabic-only invoices.",
          ],
        });
        setErrorMessage(
          "Client name (Arabic) is required for Arabic-only invoices."
        );
        formRef.current
          ?.querySelector<HTMLElement>('[name="buyer_name_ar"]')
          ?.focus();
        return;
      }
      if (items.some((it) => !it.description_ar.trim())) {
        setErrorMessage(
          "Every line item requires an Arabic description in Arabic-only mode."
        );
        return;
      }
    } else {
      if (!buyerNameEn.trim()) {
        setFieldErrors({
          buyer_name_en: ["Client / Buyer name (English) is required."],
        });
        setErrorMessage("Client / Buyer name (English) is required.");
        formRef.current
          ?.querySelector<HTMLElement>('[name="buyer_name_en"]')
          ?.focus();
        return;
      }
      if (items.some((it) => !it.description_en.trim())) {
        setErrorMessage("Every line item must have a description.");
        return;
      }
    }

    setIsSaving(true);
    try {
      const effectiveStatus = targetStatus ?? status;
      const payload = {
        profile_id: profileId,
        client_id: clientId || null,
        invoice_number: invoiceNumber.trim(),
        invoice_type: invoiceType,
        status: effectiveStatus,
        issue_date: issueDate,
        due_date: dueDate || null,
        currency,
        language_mode: languageMode,
        zatca_qr_enabled: zatcaQrEnabled,
        is_headless: isHeadless,
        headless_top_mm: safeHeadlessTopMm,
        headless_bottom_mm: safeHeadlessBottomMm,
        quantity_label: quantityLabel,
        amount_paid:
          effectiveStatus === "partially_paid"
            ? Number.parseFloat(amountPaidInput) || 0
            : undefined,
        buyer_name_en: buyerNameEn.trim() || null,
        buyer_name_ar: buyerNameAr.trim() || null,
        buyer_vat_number: buyerVat.trim() || null,
        buyer_cr_number: buyerCr.trim() || null,
        buyer_address_en: buyerAddressEn.trim() || null,
        buyer_address_ar: buyerAddressAr.trim() || null,
        buyer_email: buyerEmail.trim() || null,
        buyer_phone: buyerPhone.trim() || null,
        notes_en: notesEn.trim() || null,
        notes_ar: notesAr.trim() || null,
        payment_terms: paymentTerms.trim() || null,
        items: numericItems,
      };

      const url = existingInvoice
        ? `/api/invoices/${existingInvoice.id}`
        : "/api/invoices";
      const method = existingInvoice ? "PATCH" : "POST";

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
        setErrorMessage(data.error || "Failed to save invoice.");
        return;
      }

      setIsDirty(false);
      router.push(`/invoices/${data.invoice.id}`);
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to save invoice."
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (profiles.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 py-16">
        <div className="rounded-xl border border-black/[0.09] bg-white p-8">
          <h1 className="text-lg font-semibold text-[#121417]">
            Create a Business Profile First
          </h1>
          <p className="mt-1.5 text-sm text-[#5c6066]">
            You need at least one business profile (company name, logo, CR/VAT
            number) before creating an invoice.
          </p>
          <div className="mt-5 flex gap-2.5">
            <Link
              href="/profiles"
              className="inline-flex min-h-9 items-center rounded-lg bg-[#14171a] px-4 py-2 text-xs font-semibold text-white no-underline hover:bg-[#262b30]"
            >
              Go to Profiles
            </Link>
            <Link
              href="/"
              className="inline-flex min-h-9 items-center rounded-lg border border-black/15 bg-white px-4 py-2 text-xs font-medium text-[#121417] no-underline hover:bg-[#f5f4f0]"
            >
              Back to Overview
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:overflow-hidden">
      {/* Studio Top Bar */}
      <header className="no-print flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-black/[0.08] bg-white px-4 py-2.5 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href={existingInvoice ? `/invoices/${existingInvoice.id}` : "/invoices"}
            className="inline-flex min-h-8 items-center gap-1.5 rounded-md border border-black/10 bg-[#faf9f6] px-2.5 py-1 text-xs font-medium text-[#121417] no-underline hover:bg-[#f0eee9]"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back</span>
          </Link>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-[#121417]">
              {invoiceNumber || "New Invoice"}
            </span>
            {isDirty && (
              <span className="text-[11px] font-medium text-[#92400e]">
                • Unsaved
              </span>
            )}
          </div>
        </div>

        {/* Quick Language Segmented Control */}
        <div
          role="group"
          aria-label="Invoice language"
          className="inline-flex rounded-lg border border-black/[0.09] bg-[#f5f4f0] p-0.5 text-xs"
        >
          {(
            [
              ["bilingual", "EN + AR"],
              ["en", "EN"],
              ["ar", "AR"],
            ] as const
          ).map(([val, text]) => (
            <button
              key={val}
              type="button"
              onClick={() => {
                markDirty();
                setLanguageMode(val);
              }}
              aria-pressed={languageMode === val}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                languageMode === val
                  ? "bg-white text-[#121417] shadow-2xs"
                  : "text-[#5c6066] hover:text-[#121417]"
              }`}
            >
              {text}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={() => void handleSave("draft")}
            className="min-h-8 rounded-lg border border-black/15 bg-white px-3 py-1.5 text-xs font-medium text-[#121417] hover:bg-[#f5f4f0] disabled:opacity-60"
          >
            Save Draft
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() =>
              void handleSave(status === "draft" ? "issued" : status)
            }
            className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[#14171a] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#262b30] disabled:opacity-60"
          >
            <Save className="size-3.5" aria-hidden="true" />
            <span>{isSaving ? "Saving..." : "Save Invoice"}</span>
          </button>
        </div>
      </header>

      {/* Split-Screen Studio Workspace */}
      <div className="grid flex-1 lg:grid-cols-[minmax(440px,46%)_minmax(0,54%)] lg:overflow-hidden">
        {/* Left: Clean Hairline-Separated Editor */}
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault();
            void handleSave();
          }}
          className="no-print divide-y divide-black/[0.07] bg-white lg:overflow-y-auto lg:border-r lg:border-black/[0.08]"
          noValidate
        >
          {errorMessage && (
            <div className="p-4">
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-900"
              >
                {errorMessage}
              </div>
            </div>
          )}

          {/* Section 1: Document & Profile */}
          <fieldset className="space-y-4 p-5 sm:p-6">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-[#878b92]">
              Document Setup
            </legend>

            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-profile"
                  className="text-xs font-medium text-[#121417]"
                >
                  From Profile
                </label>
                <select
                  id="inv-profile"
                  name="profile_id"
                  value={profileId}
                  onChange={(e) => handleProfileChange(e.target.value)}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                >
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name_en}
                      {p.is_default === 1 ? " (Default)" : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-number"
                  className="text-xs font-medium text-[#121417]"
                >
                  Invoice #
                </label>
                <input
                  id="inv-number"
                  name="invoice_number"
                  type="text"
                  required
                  value={invoiceNumber}
                  onChange={(e) => {
                    markDirty();
                    setInvoiceNumber(e.target.value);
                  }}
                  aria-invalid={Boolean(fieldErrors.invoice_number)}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[13px] text-[#121417]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-issue-date"
                  className="text-xs font-medium text-[#121417]"
                >
                  Issue Date
                </label>
                <input
                  id="inv-issue-date"
                  name="issue_date"
                  type="date"
                  required
                  value={issueDate}
                  onChange={(e) => {
                    markDirty();
                    setIssueDate(e.target.value);
                  }}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-due-date"
                  className="text-xs font-medium text-[#121417]"
                >
                  Due Date
                </label>
                <input
                  id="inv-due-date"
                  name="due_date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => {
                    markDirty();
                    setDueDate(e.target.value);
                  }}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ["standard", "Tax Invoice"],
                    ["simplified", "Simplified"],
                    ["non_vat", "Non-VAT"],
                    ["quotation", "Quotation"],
                  ] as const
                ).map(([val, text]) => (
                  <label
                    key={val}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-black/10 px-2.5 py-1 text-xs font-medium text-[#5c6066] has-checked:border-[#14171a] has-checked:bg-[#14171a] has-checked:text-white"
                  >
                    <input
                      type="radio"
                      name="invoice_type"
                      value={val}
                      checked={invoiceType === val}
                      onChange={() => {
                        markDirty();
                        setInvoiceType(val);
                      }}
                      className="sr-only"
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>

              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-[#121417]">
                <input
                  id="inv-zatca-qr"
                  name="zatca_qr_enabled"
                  type="checkbox"
                  checked={zatcaQrEnabled}
                  disabled={isNonVat}
                  onChange={(e) => {
                    markDirty();
                    setZatcaQrEnabled(e.target.checked);
                  }}
                  className="size-3.5"
                />
                <QrCode className="size-3.5 text-[#5c6066]" aria-hidden="true" />
                <span>ZATCA QR</span>
              </label>
            </div>

            {zatcaQrEnabled && !isNonVat && !sellerVatValid && (
              <p className="flex items-center gap-1.5 rounded-md bg-[#f7f6f2] px-3 py-2 text-xs text-[#92400e]">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Add a 15-digit VAT number in{" "}
                  <Link href="/profiles" className="font-semibold underline">
                    Profiles
                  </Link>{" "}
                  to generate the ZATCA QR code.
                </span>
              </p>
            )}
            {zatcaComputation.error && (
              <p className="flex items-center gap-1.5 rounded-md bg-red-50 px-3 py-2 text-xs text-red-800">
                <AlertTriangle className="size-3.5 shrink-0" aria-hidden="true" />
                <span>{zatcaComputation.error}</span>
              </p>
            )}

            <div className="rounded-lg border border-black/[0.08] bg-[#faf9f6] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-[#121417]">
                  <input
                    id="inv-headless"
                    name="is_headless"
                    type="checkbox"
                    checked={isHeadless}
                    onChange={(e) => {
                      markDirty();
                      setIsHeadless(e.target.checked);
                    }}
                    className="size-3.5"
                  />
                  <span>Headless (Pre-printed Letterhead)</span>
                </label>
                <span className="text-[11px] text-[#64686e]">
                  Hides logo, address, CR &amp; VAT header
                </span>
              </div>

              {isHeadless && (
                <div className="mt-3 grid gap-3 border-t border-black/[0.07] pt-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="inv-headless-top"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Top Empty Space (mm)
                    </label>
                    <input
                      id="inv-headless-top"
                      name="headless_top_mm"
                      type="number"
                      min={0}
                      max={150}
                      step="1"
                      value={headlessTopMm}
                      onChange={(e) => {
                        markDirty();
                        setHeadlessTopMm(e.target.value);
                      }}
                      aria-invalid={Boolean(fieldErrors.headless_top_mm)}
                      className="min-h-8 rounded-md border border-black/15 bg-white px-2.5 py-1 font-mono text-xs text-[#121417]"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="inv-headless-bottom"
                      className="text-xs font-medium text-[#121417]"
                    >
                      Bottom Empty Space (mm)
                    </label>
                    <input
                      id="inv-headless-bottom"
                      name="headless_bottom_mm"
                      type="number"
                      min={0}
                      max={150}
                      step="1"
                      value={headlessBottomMm}
                      onChange={(e) => {
                        markDirty();
                        setHeadlessBottomMm(e.target.value);
                      }}
                      aria-invalid={Boolean(fieldErrors.headless_bottom_mm)}
                      className="min-h-8 rounded-md border border-black/15 bg-white px-2.5 py-1 font-mono text-xs text-[#121417]"
                    />
                  </div>

                  <p className="text-[11px] text-[#64686e] sm:col-span-2">
                    Kept blank from top/bottom paper edges on print &amp; PDF (enter 0 for standard 14 mm print margin).
                  </p>
                </div>
              )}
            </div>
          </fieldset>

          {/* Section 2: Client / Buyer */}
          <fieldset className="space-y-3.5 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-[11px] font-semibold uppercase tracking-wider text-[#878b92]">
                Bill To
              </legend>
              {!clientId && (buyerNameEn.trim() || buyerNameAr.trim()) && (
                <button
                  type="button"
                  disabled={isSavingClient}
                  onClick={() => void handleSaveBuyerToDirectory()}
                  className="inline-flex items-center gap-1 rounded-md border border-black/10 bg-[#faf9f6] px-2 py-1 text-[11px] font-medium text-[#121417] hover:bg-[#f0eee9]"
                >
                  <UserPlus className="size-3" aria-hidden="true" />
                  <span>
                    {isSavingClient ? "Saving..." : "Save client"}
                  </span>
                </button>
              )}
            </div>

            {clientSavedMessage && (
              <p
                role="status"
                className="flex items-center gap-1.5 rounded-md bg-[#f5f4f0] px-3 py-1.5 text-xs text-[#166534]"
              >
                <Check className="size-3.5" aria-hidden="true" />
                {clientSavedMessage}
              </p>
            )}

            {clients.length > 0 && (
              <select
                aria-label="Quick-fill from Client Directory"
                name="client_id"
                value={clientId}
                onChange={(e) => handleClientSelect(e.target.value)}
                className="min-h-9 w-full rounded-lg border border-black/15 bg-[#faf9f6] px-2.5 py-1.5 text-[13px] text-[#121417]"
              >
                <option value="">Pick saved client or enter below…</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name_en}
                    {c.vat_number ? ` (${c.vat_number})` : ""}
                  </option>
                ))}
              </select>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {showEnglishFields && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="inv-buyer-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Client Name (EN) *
                  </label>
                  <input
                    id="inv-buyer-en"
                    name="buyer_name_en"
                    type="text"
                    required
                    value={buyerNameEn}
                    onChange={(e) => {
                      markDirty();
                      setBuyerNameEn(e.target.value);
                    }}
                    aria-invalid={Boolean(fieldErrors.buyer_name_en)}
                    className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}

              {showArabicFields && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="inv-buyer-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Client Name (AR{languageMode === "ar" ? " *" : ""})
                  </label>
                  <input
                    id="inv-buyer-ar"
                    name="buyer_name_ar"
                    type="text"
                    dir="rtl"
                    required={languageMode === "ar"}
                    value={buyerNameAr}
                    onChange={(e) => {
                      markDirty();
                      setBuyerNameAr(e.target.value);
                    }}
                    aria-invalid={Boolean(fieldErrors.buyer_name_ar)}
                    className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-buyer-vat"
                  className="text-xs font-medium text-[#121417]"
                >
                  Client VAT (15 digits)
                </label>
                <input
                  id="inv-buyer-vat"
                  name="buyer_vat_number"
                  type="text"
                  inputMode="numeric"
                  maxLength={15}
                  value={buyerVat}
                  onChange={(e) => {
                    markDirty();
                    setBuyerVat(e.target.value);
                  }}
                  aria-invalid={Boolean(fieldErrors.buyer_vat_number)}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[13px] text-[#121417]"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-buyer-cr"
                  className="text-xs font-medium text-[#121417]"
                >
                  Client CR
                </label>
                <input
                  id="inv-buyer-cr"
                  name="buyer_cr_number"
                  type="text"
                  inputMode="numeric"
                  value={buyerCr}
                  onChange={(e) => {
                    markDirty();
                    setBuyerCr(e.target.value);
                  }}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[13px] text-[#121417]"
                />
              </div>

              {showEnglishFields && (
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor="inv-buyer-addr-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (EN)
                  </label>
                  <input
                    id="inv-buyer-addr-en"
                    name="buyer_address_en"
                    type="text"
                    value={buyerAddressEn}
                    onChange={(e) => {
                      markDirty();
                      setBuyerAddressEn(e.target.value);
                    }}
                    className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}

              {showArabicFields && (
                <div className="flex flex-col gap-1 sm:col-span-2">
                  <label
                    htmlFor="inv-buyer-addr-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Address (AR)
                  </label>
                  <input
                    id="inv-buyer-addr-ar"
                    name="buyer_address_ar"
                    type="text"
                    dir="rtl"
                    value={buyerAddressAr}
                    onChange={(e) => {
                      markDirty();
                      setBuyerAddressAr(e.target.value);
                    }}
                    className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}
            </div>
          </fieldset>

          {/* Section 3: Compact Spreadsheet Line Items */}
          <fieldset className="space-y-3 p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-[11px] font-semibold uppercase tracking-wider text-[#878b92]">
                Line Items
              </legend>
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Unit column label"
                  className="inline-flex rounded-md border border-black/10 bg-[#faf9f6] p-0.5 text-[11px]"
                >
                  {(["units", "hours", "days", "qty"] as const).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        markDirty();
                        setQuantityLabel(opt);
                      }}
                      aria-pressed={quantityLabel === opt}
                      className={`rounded px-2 py-0.5 font-medium transition ${
                        quantityLabel === opt
                          ? "bg-white text-[#121417] shadow-2xs"
                          : "text-[#5c6066] hover:text-[#121417]"
                      }`}
                    >
                      {QUANTITY_LABEL_OPTIONS[opt].en}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={addItem}
                  className="inline-flex items-center gap-1 rounded-md border border-black/10 bg-[#faf9f6] px-2.5 py-1 text-xs font-medium text-[#121417] hover:bg-[#f0eee9]"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  <span>Add Row</span>
                </button>
              </div>
            </div>

            <div className="divide-y divide-black/[0.06] overflow-hidden rounded-lg border border-black/[0.09]">
              {items.map((item, idx) => (
                <div key={item.key} className="space-y-2 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#878b92]">
                      #{idx + 1}
                    </span>
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold tabular-nums text-[#121417]">
                        <MoneyAmount
                          amount={totals.items[idx]?.line_total ?? 0}
                          currency={currency}
                        />
                      </span>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItem(item.key)}
                          aria-label={`Remove item ${idx + 1}`}
                          className="rounded p-1 text-[#878b92] hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2">
                    {showEnglishFields && (
                      <input
                        aria-label={`Item ${idx + 1} description (English)`}
                        type="text"
                        required
                        value={item.description_en}
                        onChange={(e) =>
                          updateItem(item.key, "description_en", e.target.value)
                        }
                        placeholder="Description (EN) *"
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2.5 py-1 text-[13px] text-[#121417]"
                      />
                    )}
                    {showArabicFields && (
                      <input
                        aria-label={`Item ${idx + 1} description (Arabic)`}
                        type="text"
                        dir="rtl"
                        required={languageMode === "ar"}
                        value={item.description_ar}
                        onChange={(e) =>
                          updateItem(item.key, "description_ar", e.target.value)
                        }
                        placeholder={
                          languageMode === "ar"
                            ? "الوصف (مطلوب)"
                            : "الوصف (اختياري)"
                        }
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2.5 py-1 text-[13px] text-[#121417]"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <div className="flex flex-col gap-0.5">
                      <label
                        htmlFor={`item-qty-${item.key}`}
                        className="text-[10px] font-medium text-[#64686e]"
                      >
                        {qtyLabels.en}
                      </label>
                      <input
                        id={`item-qty-${item.key}`}
                        type="text"
                        inputMode="decimal"
                        value={item.quantity}
                        onChange={(e) =>
                          updateItem(item.key, "quantity", e.target.value)
                        }
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2 py-1 font-mono text-xs text-[#121417]"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label
                        htmlFor={`item-price-${item.key}`}
                        className="text-[10px] font-medium text-[#64686e]"
                      >
                        {qtyLabels.rateEn}
                      </label>
                      <input
                        id={`item-price-${item.key}`}
                        type="text"
                        inputMode="decimal"
                        value={item.unit_price}
                        onChange={(e) =>
                          updateItem(item.key, "unit_price", e.target.value)
                        }
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2 py-1 font-mono text-xs text-[#121417]"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label
                        htmlFor={`item-disc-${item.key}`}
                        className="text-[10px] font-medium text-[#64686e]"
                      >
                        Discount
                      </label>
                      <input
                        id={`item-disc-${item.key}`}
                        type="text"
                        inputMode="decimal"
                        value={item.discount}
                        onChange={(e) =>
                          updateItem(item.key, "discount", e.target.value)
                        }
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2 py-1 font-mono text-xs text-[#121417]"
                      />
                    </div>
                    <div className="flex flex-col gap-0.5">
                      <label
                        htmlFor={`item-vat-${item.key}`}
                        className="text-[10px] font-medium text-[#64686e]"
                      >
                        VAT %
                      </label>
                      <input
                        id={`item-vat-${item.key}`}
                        type="text"
                        inputMode="decimal"
                        disabled={isNonVat}
                        value={isNonVat ? "0" : item.vat_rate}
                        onChange={(e) =>
                          updateItem(item.key, "vat_rate", e.target.value)
                        }
                        className="min-h-8 rounded-md border border-black/15 bg-white px-2 py-1 font-mono text-xs text-[#121417] disabled:bg-[#f5f4f0]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          {/* Section 4: Payment & Notes */}
          <fieldset className="space-y-3.5 p-5 sm:p-6">
            <legend className="text-[11px] font-semibold uppercase tracking-wider text-[#878b92]">
              Payment &amp; Notes
            </legend>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="inv-status"
                  className="text-xs font-medium text-[#121417]"
                >
                  Status
                </label>
                <select
                  id="inv-status"
                  name="status"
                  value={status}
                  onChange={(e) => {
                    markDirty();
                    setStatus(e.target.value as InvoiceStatus);
                  }}
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                >
                  <option value="draft">Draft</option>
                  <option value="issued">Issued</option>
                  <option value="paid">Paid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              {status === "partially_paid" && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="inv-amount-paid"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Amount Paid ({currency})
                  </label>
                  <input
                    id="inv-amount-paid"
                    name="amount_paid"
                    type="text"
                    inputMode="decimal"
                    value={amountPaidInput}
                    onChange={(e) => {
                      markDirty();
                      setAmountPaidInput(e.target.value);
                    }}
                    className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 font-mono text-[13px] text-[#121417]"
                  />
                </div>
              )}

              <div
                className={`flex flex-col gap-1 ${
                  status === "partially_paid" ? "sm:col-span-2" : ""
                }`}
              >
                <label
                  htmlFor="inv-terms"
                  className="text-xs font-medium text-[#121417]"
                >
                  Payment Terms
                </label>
                <input
                  id="inv-terms"
                  name="payment_terms"
                  type="text"
                  value={paymentTerms}
                  onChange={(e) => {
                    markDirty();
                    setPaymentTerms(e.target.value);
                  }}
                  placeholder="Net 15 days"
                  className="min-h-9 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                />
              </div>

              {showEnglishFields && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="inv-notes-en"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Notes (EN)
                  </label>
                  <textarea
                    id="inv-notes-en"
                    name="notes_en"
                    rows={2}
                    value={notesEn}
                    onChange={(e) => {
                      markDirty();
                      setNotesEn(e.target.value);
                    }}
                    className="rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}

              {showArabicFields && (
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="inv-notes-ar"
                    className="text-xs font-medium text-[#121417]"
                  >
                    Notes (AR)
                  </label>
                  <textarea
                    id="inv-notes-ar"
                    name="notes_ar"
                    rows={2}
                    dir="rtl"
                    value={notesAr}
                    onChange={(e) => {
                      markDirty();
                      setNotesAr(e.target.value);
                    }}
                    className="rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[13px] text-[#121417]"
                  />
                </div>
              )}
            </div>
          </fieldset>
        </form>

        {/* Right: Warm Desk Mat Framing A4 Paper Sheet */}
        <section
          aria-label="Document preview"
          className="bg-[#e9e6de] p-5 sm:p-8 lg:overflow-y-auto"
        >
          <div className="mx-auto max-w-[740px]">
            <InvoicePreview data={previewData} />
          </div>
        </section>
      </div>
    </div>
  );
}
