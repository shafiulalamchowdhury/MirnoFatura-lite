import { z } from "zod";

const optionalTrimmedString = (maxLength = 250) =>
  z
    .string()
    .trim()
    .max(maxLength)
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

const optionalEmail = z
  .string()
  .trim()
  .max(160)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
    message: "Please enter a valid email address.",
  });

const optionalSaudiVat = z
  .string()
  .trim()
  .max(30)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || /^\d{15}$/.test(v), {
    message:
      "VAT number must be 15 digits (or leave blank if not VAT registered).",
  });

const utf8Encoder = new TextEncoder();

export const profileInputSchema = z.object({
  name_en: z
    .string()
    .trim()
    .min(1, "Business name (English) is required.")
    .max(160)
    .refine((v) => utf8Encoder.encode(v).length <= 255, {
      message: "Business name (English) must fit within 255 UTF-8 bytes for ZATCA QR.",
    }),
  name_ar: optionalTrimmedString(160).refine(
    (v) => v === null || utf8Encoder.encode(v).length <= 255,
    {
      message:
        "Business name (Arabic) must fit within 255 UTF-8 bytes for ZATCA QR.",
    }
  ),
  cr_number: optionalTrimmedString(60),
  vat_number: optionalSaudiVat,
  email: optionalEmail,
  phone: optionalTrimmedString(60),
  website: optionalTrimmedString(200),
  address_en: optionalTrimmedString(300),
  address_ar: optionalTrimmedString(300),
  city: optionalTrimmedString(100),
  postal_code: optionalTrimmedString(30),
  country: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "Saudi Arabia")),
  bank_name: optionalTrimmedString(120),
  bank_account_name: optionalTrimmedString(160),
  iban: optionalTrimmedString(60),
  currency: z
    .string()
    .trim()
    .min(3)
    .max(6)
    .optional()
    .transform((v) => (v ? v.toUpperCase() : "SAR")),
  default_vat_rate: z.coerce.number().min(0).max(100).default(15),
  zatca_qr_enabled: z.boolean().default(true),
  bilingual_enabled: z.boolean().default(true),
  invoice_prefix: z
    .string()
    .trim()
    .min(1, "Invoice prefix is required.")
    .max(20)
    .default("INV"),
  next_invoice_number: z.coerce.number().int().min(1).default(1),
  default_notes_en: optionalTrimmedString(1000),
  default_notes_ar: optionalTrimmedString(1000),
  is_default: z.boolean().default(false),
});

export type ProfileInput = z.infer<typeof profileInputSchema>;

export const clientInputSchema = z.object({
  profile_id: z
    .string()
    .trim()
    .optional()
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null)),
  name_en: z
    .string()
    .trim()
    .min(1, "Client name (English) is required.")
    .max(160),
  name_ar: optionalTrimmedString(160),
  cr_number: optionalTrimmedString(60),
  vat_number: optionalSaudiVat,
  email: optionalEmail,
  phone: optionalTrimmedString(60),
  address_en: optionalTrimmedString(300),
  address_ar: optionalTrimmedString(300),
  city: optionalTrimmedString(100),
  postal_code: optionalTrimmedString(30),
  country: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : "Saudi Arabia")),
  notes: optionalTrimmedString(1000),
});

export type ClientInput = z.infer<typeof clientInputSchema>;

export const invoiceItemInputSchema = z.object({
  description_en: optionalTrimmedString(500),
  description_ar: optionalTrimmedString(500),
  quantity: z.coerce.number().min(0.0001, "Quantity must be greater than 0."),
  unit_price: z.coerce.number().min(0, "Unit price cannot be negative."),
  discount: z.coerce.number().min(0, "Discount cannot be negative.").default(0),
  vat_rate: z.coerce.number().min(0).max(100).default(15),
});

export const invoiceInputSchema = z
  .object({
    profile_id: z.string().trim().min(1, "Please select a business profile."),
    client_id: z
      .string()
      .trim()
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v : null)),
    invoice_number: z
      .string()
      .trim()
      .min(1, "Invoice number is required.")
      .max(60),
    invoice_type: z
      .enum(["standard", "simplified", "non_vat", "quotation"])
      .default("standard"),
    status: z
      .enum(["draft", "issued", "paid", "partially_paid", "cancelled"])
      .default("issued"),
    issue_date: z.string().trim().min(1, "Issue date is required."),
    due_date: optionalTrimmedString(40),
    currency: z
      .string()
      .trim()
      .min(3)
      .max(6)
      .default("SAR")
      .transform((v) => v.toUpperCase()),
    language_mode: z.enum(["bilingual", "en", "ar"]).default("bilingual"),
    zatca_qr_enabled: z.boolean().default(true),
    is_headless: z.boolean().default(false),
    headless_top_mm: z.coerce
      .number()
      .min(0, "Top empty space cannot be negative.")
      .max(150, "Top empty space cannot exceed 150 mm.")
      .default(40),
    headless_bottom_mm: z.coerce
      .number()
      .min(0, "Bottom empty space cannot be negative.")
      .max(150, "Bottom empty space cannot exceed 150 mm.")
      .default(0),
    quantity_label: z.enum(["units", "hours", "days", "qty"]).default("units"),
    amount_paid: z.coerce.number().min(0).optional(),
    buyer_name_en: optionalTrimmedString(160),
    buyer_name_ar: optionalTrimmedString(160),
    buyer_vat_number: optionalSaudiVat,
    buyer_cr_number: optionalTrimmedString(60),
    buyer_address_en: optionalTrimmedString(300),
    buyer_address_ar: optionalTrimmedString(300),
    buyer_email: optionalEmail,
    buyer_phone: optionalTrimmedString(60),
    notes_en: optionalTrimmedString(2000),
    notes_ar: optionalTrimmedString(2000),
    payment_terms: optionalTrimmedString(300),
    items: z
      .array(invoiceItemInputSchema)
      .min(1, "Add at least one line item to the invoice."),
  })
  .superRefine((data, ctx) => {
    if (
      data.is_headless &&
      data.headless_top_mm + data.headless_bottom_mm > 220
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["headless_top_mm"],
        message:
          "Combined top and bottom empty space cannot exceed 220 mm on an A4 sheet.",
      });
    }

    if (data.language_mode === "ar") {
      if (!data.buyer_name_ar) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["buyer_name_ar"],
          message: "Client name (Arabic) is required for Arabic-only invoices.",
        });
      }
      data.items.forEach((item, index) => {
        if (!item.description_ar) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["items", index, "description_ar"],
            message: `Item #${index + 1} requires an Arabic description.`,
          });
        }
      });
    } else {
      if (!data.buyer_name_en) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["buyer_name_en"],
          message: "Client / Buyer name (English) is required.",
        });
      }
      data.items.forEach((item, index) => {
        if (!item.description_en) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["items", index, "description_en"],
            message: `Item #${index + 1} requires an English description.`,
          });
        }
      });
    }
  });

export type InvoiceItemInput = z.infer<typeof invoiceItemInputSchema>;
export type InvoiceInput = z.infer<typeof invoiceInputSchema>;
