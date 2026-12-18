import type { PlayerProfile } from '@1coe/shared';
import { LogIn, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { apiRequest } from '../../lib/api-client';

export function AuthView() {
  const [studentId, setStudentId] = useState('6810110455');
  const [displayName, setDisplayName] = useState('Freshy CoE');
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const data = await apiRequest<PlayerProfile>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ studentId, displayName }),
      });
      setProfile(data);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Login failed');
    }
  }

  return (
    <section className="max-w-md space-y-4">
      <h1 className="text-2xl font-bold text-white">Student Auth</h1>
      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/70 p-4"
      >
        <label className="block space-y-1 text-sm">
          <span className="text-slate-300">Student ID</span>
          <input
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="text-slate-300">Display Name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white outline-none focus:border-indigo-500"
          />
        </label>
        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500"
        >
          <LogIn className="h-4 w-4" />
          <span>Sign In</span>
        </button>
      </form>
      {error && <p className="text-sm text-rose-400">{error}</p>}
      {profile && (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
          <UserCheck className="h-4 w-4 shrink-0" />
          <span>
            Signed in as {profile.displayName} ({profile.cohort})
          </span>
        </div>
      )}
    </section>
  );
}
