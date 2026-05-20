"use client";

import { useState } from "react";

export function ImportPanel({ onImported }: { onImported: () => void }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    const form = e.currentTarget;
    const data = new FormData(form);

    try {
      const res = await fetch("/api/import", { method: "POST", body: data });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Import failed");
      setMessage(
        `Imported ${json.imported} stores (${json.withUrl} with URLs, ${json.missing} missing).`,
      );
      form.reset();
      onImported();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Import failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-zinc-300"
      >
        Import Manager CSVs
        <span className="text-zinc-600">{open ? "−" : "+"}</span>
      </button>
      {open && (
        <form onSubmit={handleSubmit} className="space-y-3 border-t border-zinc-800 px-4 py-4">
          <label className="block text-xs text-zinc-500">
            all-stores CSV (required)
            <input
              name="allStores"
              type="file"
              accept=".csv"
              required
              className="mt-1 block w-full text-sm text-zinc-300 file:mr-3 file:rounded file:border-0 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:text-zinc-200"
            />
          </label>
          <label className="block text-xs text-zinc-500">
            Store Groups CSV (optional)
            <input
              name="storeGroups"
              type="file"
              accept=".csv"
              className="mt-1 block w-full text-sm text-zinc-300 file:mr-3 file:rounded file:border-0 file:bg-zinc-800 file:px-3 file:py-1.5 file:text-xs file:text-zinc-200"
            />
          </label>
          <button
            type="submit"
            disabled={loading}
            className="rounded-md bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 hover:bg-white disabled:opacity-50"
          >
            {loading ? "Importing…" : "Import"}
          </button>
          {message && <p className="text-xs text-zinc-400">{message}</p>}
        </form>
      )}
    </div>
  );
}
