import { FolderOpen, HardDrive } from "lucide-react";
import { getDatabaseHealth } from "@/lib/db";
import { getBackupsDir, getLogosDir, getStampsDir } from "@/lib/paths";
import { BackupManager } from "@/components/BackupManager";

export const dynamic = "force-dynamic";

export default function SettingsPage() {
  const health = getDatabaseHealth();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[#121417]">
          Backups &amp; Storage
        </h1>
        <p className="mt-1 text-sm text-[#5c6066]">
          Move your workspace between macOS and Windows PCs or keep offline
          archives.
        </p>
      </header>

      <BackupManager />

      <details className="rounded-xl border border-black/[0.09] bg-white px-5 py-4">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-[#121417]">
          <span className="flex items-center gap-2">
            <HardDrive className="size-4 text-[#5c6066]" aria-hidden="true" />
            Storage Locations (Advanced)
          </span>
          <span className="font-medium text-[#64686e]">Show paths</span>
        </summary>
        <dl className="mt-4 grid gap-3 border-t border-black/[0.07] pt-4 text-xs sm:grid-cols-3">
          <div className="rounded-lg bg-[#f5f4f0] p-3">
            <dt className="flex items-center gap-1.5 font-semibold text-[#121417]">
              <FolderOpen
                className="size-3.5 text-[#5c6066]"
                aria-hidden="true"
              />
              Data File
            </dt>
            <dd className="mt-1 break-all font-mono text-[11px] text-[#5c6066]">
              {health.dbPath}
            </dd>
          </div>
          <div className="rounded-lg bg-[#f5f4f0] p-3">
            <dt className="flex items-center gap-1.5 font-semibold text-[#121417]">
              <FolderOpen
                className="size-3.5 text-[#5c6066]"
                aria-hidden="true"
              />
              Logos &amp; Stamps
            </dt>
            <dd className="mt-1 break-all font-mono text-[11px] text-[#5c6066]">
              {getLogosDir()}
              <br />
              {getStampsDir()}
            </dd>
          </div>
          <div className="rounded-lg bg-[#f5f4f0] p-3">
            <dt className="flex items-center gap-1.5 font-semibold text-[#121417]">
              <FolderOpen
                className="size-3.5 text-[#5c6066]"
                aria-hidden="true"
              />
              Safety Snapshots
            </dt>
            <dd className="mt-1 break-all font-mono text-[11px] text-[#5c6066]">
              {getBackupsDir()}
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
