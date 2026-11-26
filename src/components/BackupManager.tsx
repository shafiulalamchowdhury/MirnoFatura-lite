"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Download, ShieldAlert, Upload } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";

export function BackupManager() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingPayload, setPendingPayload] = useState<unknown | null>(null);
  const [pendingFilename, setPendingFilename] = useState<string>("");
  const [isRestoring, setIsRestoring] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setStatusMessage(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      setPendingFilename(file.name);
      setPendingPayload(parsed);
    } catch {
      setErrorMessage("Could not parse the selected file as valid JSON.");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirmRestore = async () => {
    if (!pendingPayload) return;
    const payload = pendingPayload;
    setPendingPayload(null);
    setIsRestoring(true);
    setErrorMessage(null);

    try {
      const res = await fetch("/api/backup/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Restore failed.");
      }

      const c = data.restoredCounts;
      setStatusMessage(
        `Restored ${c.profiles} profile(s), ${c.clients} client(s), ${c.invoices} invoice(s), and ${c.assets} image asset(s). A pre-restore safety snapshot was saved locally.`
      );
      router.refresh();
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to restore backup."
      );
    } finally {
      setIsRestoring(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleCancelRestore = () => {
    setPendingPayload(null);
    setPendingFilename("");
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="space-y-4">
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2 rounded-lg border border-black/10 bg-white px-4 py-3 text-sm text-[#121417]"
        >
          <Check
            className="mt-0.5 size-4 shrink-0 text-[#166534]"
            aria-hidden="true"
          />
          <span>{statusMessage}</span>
        </div>
      )}

      {errorMessage && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          {errorMessage}
        </div>
      )}

      <div className="divide-y divide-black/[0.08] overflow-hidden rounded-xl border border-black/[0.09] bg-white md:grid md:grid-cols-2 md:divide-x md:divide-y-0">
        <section className="p-6">
          <h2 className="text-sm font-semibold text-[#121417]">
            Export Portable Backup
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5c6066]">
            Downloads a single file containing all profiles, clients, invoices,
            and uploaded company logos/stamps.
          </p>
          <a
            href="/api/backup/export"
            className="mt-5 inline-flex min-h-10 items-center gap-2 rounded-lg bg-[#14171a] px-4 py-2 text-[13px] font-semibold text-white no-underline transition hover:bg-[#262b30]"
          >
            <Download className="size-4" aria-hidden="true" />
            <span>Download Backup</span>
          </a>
        </section>

        <section className="p-6">
          <h2 className="text-sm font-semibold text-[#121417]">
            Restore from Backup
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[#5c6066]">
            Load a backup exported from MirnoFatura (Lite). A safety snapshot of
            your current data is saved automatically first.
          </p>
          <div className="mt-5">
            <label
              htmlFor="backup-restore-input"
              className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-lg border border-black/15 bg-white px-4 py-2 text-[13px] font-semibold text-[#121417] transition hover:bg-[#f5f4f0]"
            >
              <Upload className="size-4" aria-hidden="true" />
              <span>
                {isRestoring ? "Restoring..." : "Select Backup File (.json)"}
              </span>
            </label>
            <input
              ref={fileInputRef}
              id="backup-restore-input"
              type="file"
              accept="application/json,.json"
              disabled={isRestoring}
              onChange={handleFileChange}
              className="sr-only"
            />
          </div>
          <p className="mt-2.5 flex items-center gap-1.5 text-xs text-[#92400e]">
            <ShieldAlert className="size-3.5 shrink-0" aria-hidden="true" />
            <span>
              Restoring replaces your current profiles, clients, and invoices.
            </span>
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingPayload)}
        title="Restore Backup?"
        description={`Replace your current profiles, clients, and invoices with "${pendingFilename}"? A safety backup of your current data will be saved automatically first.`}
        confirmLabel="Restore Backup"
        onConfirm={handleConfirmRestore}
        onCancel={handleCancelRestore}
      />
    </div>
  );
}
