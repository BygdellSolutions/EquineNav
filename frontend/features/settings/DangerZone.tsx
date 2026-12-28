"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";

import { useOrgId } from "@/components/shell/org-context";
import { Button } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { apiDownloadExport, apiFetch } from "@/lib/api/client";
import type { ApiError } from "@/lib/api/errors";
import type { Member, Role } from "@/lib/api/types";
import { useLanguage } from "@/lib/i18n/language";
import { SETTINGS } from "@/lib/i18n/settings";
import { SHELL } from "@/lib/i18n/shell";

type DangerText = (typeof SETTINGS)["en"]["danger"];

/**
 * Leaving, transferring ownership and deleting the organization. Each asks for the password (FastAPI's "recent
 * authentication"); which actions are offered is a convenience, the backend decides everything from fresh rows.
 */
export function DangerZone({
  organizationName,
  role,
  members,
  passwordChecked,
  recentExport = false,
}: {
  organizationName: string;
  role: Role | undefined;
  /** The organization's members (owners and admins can read them); empty for everyone else. */
  members: Member[];
  /** False in the development sign-in, which has no passwords (the field is then not checked). */
  passwordChecked: boolean;
  /** A complete copy was downloaded recently enough that deleting needs no "no copy" statement (FastAPI decided). */
  recentExport?: boolean;
}) {
  const t = SETTINGS[useLanguage()].danger;
  // Kept here, above the sections: after a transfer the page refreshes and the transfer section itself is gone
  // (the person is no longer an owner), but the confirmation must stay.
  const [transferred, setTransferred] = useState(false);
  // Whether a copy of the data was downloaded in the last day (the rule FastAPI applies when the organization is deleted).
  const [copyMade, setCopyMade] = useState(recentExport);
  const isOwner = role === "owner";
  const owners = members.filter((member) => member.role === "owner").length;
  const soleOwner = isOwner && owners <= 1;
  return (
    <section aria-label={t.title} data-testid="danger-zone" className="flex max-w-xl flex-col gap-5 rounded-xl border-2 border-(--danger) bg-panel p-5">
      <h2 className="text-lg font-semibold tone-danger tone-text">{t.title}</h2>
      {transferred && <Notice testId="transferred">{t.transferred}</Notice>}
      <LeaveSection soleOwner={soleOwner} passwordChecked={passwordChecked} />
      {isOwner && <TransferSection members={members.filter((member) => !member.is_you && member.role !== "owner")} passwordChecked={passwordChecked} onTransferred={() => setTransferred(true)} />}
      {isOwner && <ExportSection passwordChecked={passwordChecked} onDownloaded={() => setCopyMade(true)} />}
      {isOwner && <DeleteSection organizationName={organizationName} passwordChecked={passwordChecked} copyMade={copyMade} />}
    </section>
  );
}

function useAction() {
  const t = SETTINGS[useLanguage()].danger;
  const orgId = useOrgId();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  async function run(path: string, body: Record<string, unknown>, explain: (error: ApiError, t: DangerText) => string, doneWhen: ApiError["kind"][] = []): Promise<boolean> {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    setError(null);
    try {
      const result = await apiFetch(orgId, path, { method: "POST", body });
      if (result.ok || doneWhen.includes(result.error.kind)) return true;
      setError(explain(result.error, t));
      return false;
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return { pending, error, run };
}

function explainCommon(error: ApiError, t: DangerText): string {
  if (error.kind === "forbidden" || error.kind === "client") return error.message;
  if (error.kind === "conflict" && error.code === "last_owner") return t.lastOwner;
  if (error.kind === "network") return t.noAnswer;
  return error.message || t.failed;
}

function PasswordField({ value, onChange, checked, name }: { value: string; onChange: (value: string) => void; checked: boolean; name: string }) {
  const t = SETTINGS[useLanguage()].danger;
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {t.password}
      <input
        type="password"
        name={name}
        autoComplete="current-password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900"
      />
      {!checked && <span className="text-xs font-normal text-zinc-500">{t.devSignIn}</span>}
    </label>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 border-t border-(--danger)/30 pt-4 first-of-type:border-t-0 first-of-type:pt-0">
      <h3 className="font-medium">{title}</h3>
      {children}
    </div>
  );
}

function LeaveSection({ soleOwner, passwordChecked }: { soleOwner: boolean; passwordChecked: boolean }) {
  const t = SETTINGS[useLanguage()].danger;
  const { pending, error, run } = useAction();
  const [password, setPassword] = useState("");
  if (soleOwner) {
    return (
      <Part title={t.leave}>
        <Notice testId="sole-owner">
          {t.soleOwner}
        </Notice>
      </Part>
    );
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    // A membership that is already gone (404) counts as left: the organization is out of reach either way.
    if (await run("/members/leave", { password }, explainCommon, ["not_found"])) {
      // A full page load: nothing of the organization just left may stay in the page.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    }
  }
  return (
    <Part title={t.leave}>
      <form onSubmit={submit} className="flex flex-col gap-2" aria-label={t.leave}>
        <p className="text-sm">{t.leaveText}</p>
        <PasswordField value={password} onChange={setPassword} checked={passwordChecked} name="leave_password" />
        {error && <Notice tone="error" testId="leave-error">{error}</Notice>}
        <div>
          <Button type="submit" disabled={pending} data-testid="leave-organization" variant="secondary">
            {pending ? t.leaving : t.leave}
          </Button>
        </div>
      </form>
    </Part>
  );
}

function TransferSection({ members, passwordChecked, onTransferred }: { members: Member[]; passwordChecked: boolean; onTransferred: () => void }) {
  const t = SETTINGS[useLanguage()].danger;
  const router = useRouter();
  const { pending, error, run } = useAction();
  const role = SHELL[useLanguage()].roles;
  const [target, setTarget] = useState("");
  const [password, setPassword] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (await run("/organization/transfer-ownership", { membership_id: target, password }, explainCommon)) {
      setPassword("");
      onTransferred();
      router.refresh();
    }
  }
  return (
    <Part title={t.transfer}>
      {members.length === 0 ? (
        <p className="text-sm text-zinc-500" data-testid="no-transfer-candidates">
          {t.nobody}
        </p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-2" aria-label={t.transfer}>
          <p className="text-sm">{t.transferText}</p>
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t.newOwner}
            <select name="membership_id" value={target} onChange={(event) => setTarget(event.target.value)} className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900">
              <option value="">{t.chooseMember}</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name} ({member.email}, {role[member.role]})
                </option>
              ))}
            </select>
          </label>
          <PasswordField value={password} onChange={setPassword} checked={passwordChecked} name="transfer_password" />
          {error && <Notice tone="error" testId="transfer-error">{error}</Notice>}
          <div>
            <Button type="submit" disabled={pending || target === ""} data-testid="transfer-ownership" variant="secondary">
              {pending ? t.transferring : t.transfer}
            </Button>
          </div>
        </form>
      )}
    </Part>
  );
}

function ExportSection({ passwordChecked, onDownloaded }: { passwordChecked: boolean; onDownloaded: () => void }) {
  const t = SETTINGS[useLanguage()].danger;
  const orgId = useOrgId();
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const inFlight = useRef(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    setError(null);
    setDone(null);
    try {
      const result = await apiDownloadExport(orgId, password);
      if (!result.ok) {
        setError(result.error.status === 429 ? t.tooManyCopies : explainCommon(result.error, t));
        return;
      }
      const url = URL.createObjectURL(result.data.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.data.filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setPassword("");
      setDone(result.data.filename);
      onDownloaded();
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }
  return (
    <Part title={t.download}>
      <form onSubmit={submit} className="flex flex-col gap-2" aria-label={t.download}>
        <p className="text-sm">
          {t.downloadText}
        </p>
        <PasswordField value={password} onChange={setPassword} checked={passwordChecked} name="export_password" />
        {error && <Notice tone="error" testId="export-error">{error}</Notice>}
        {done && <Notice testId="export-done">{t.downloaded(done)}</Notice>}
        <div>
          <Button type="submit" disabled={pending} data-testid="download-copy" variant="secondary">
            {pending ? t.preparing : t.downloadButton}
          </Button>
        </div>
      </form>
    </Part>
  );
}

function DeleteSection({ organizationName, passwordChecked, copyMade }: { organizationName: string; passwordChecked: boolean; copyMade: boolean }) {
  const t = SETTINGS[useLanguage()].danger;
  const { pending, error, run } = useAction();
  const [withoutCopy, setWithoutCopy] = useState(false);
  const [typed, setTyped] = useState("");
  const [password, setPassword] = useState("");
  const [understood, setUnderstood] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    const explain = (failure: ApiError) =>
      failure.kind === "validation"
        ? t.typeExactly
        : failure.kind === "conflict" && failure.code === "export_required"
          ? t.copyFirst
          : explainCommon(failure, t);
    if (await run("/organization/delete", { confirm_name: typed, password, without_copy: !copyMade && withoutCopy }, explain)) {
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/");
    }
  }
  return (
    <Part title={t.delete}>
      <form onSubmit={submit} className="flex flex-col gap-2" aria-label={t.delete}>
        <div className="text-sm" data-testid="delete-warning">
          <p className="font-semibold tone-danger tone-text">{t.deleteWarning}</p>
          <p>
            {t.deleteText}
          </p>
          <p className="mt-1">
            {t.bookkeeping}
          </p>
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium">
          {t.typeName} <span className="font-mono">{organizationName}</span>
          <input name="confirm_name" value={typed} onChange={(event) => setTyped(event.target.value)} autoComplete="off" className="rounded border border-zinc-400 px-2 py-1 font-normal dark:bg-zinc-900" />
        </label>
        <PasswordField value={password} onChange={setPassword} checked={passwordChecked} name="delete_password" />
        {copyMade ? (
          <Notice testId="copy-made">{t.copyMade}</Notice>
        ) : (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="without_copy" checked={withoutCopy} onChange={(event) => setWithoutCopy(event.target.checked)} data-testid="without-copy" />
            {t.noCopy}
          </label>
        )}
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="understood" checked={understood} onChange={(event) => setUnderstood(event.target.checked)} />
          {t.understood}
        </label>
        {error && <Notice tone="error" testId="delete-error">{error}</Notice>}
        <div>
          <Button type="submit" disabled={pending || !understood || typed === "" || !(copyMade || withoutCopy)} data-testid="delete-organization" variant="danger">
            {pending ? t.deleting : t.deleteButton}
          </Button>
        </div>
      </form>
    </Part>
  );
}
