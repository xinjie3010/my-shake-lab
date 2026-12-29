'use client';

import React, { useState } from 'react';
import { Cloud, Database, KeyRound, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useShakeLab } from '@/context/ShakeLabContext';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export default function AuthAndSyncPage() {
  const {
    supabaseConfigured,
    supabaseUser,
    storageMode,
    isSyncingCloud,
    syncToSupabaseCloud,
    refreshSupabaseSession,
    addToast,
  } = useShakeLab();

  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const client = getSupabaseBrowserClient();
    if (!client) return;

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await refreshSupabaseSession();
        addToast('Signed in to Supabase Cloud!');
      } else {
        const { error } = await client.auth.signUp({ email, password });
        if (error) throw error;
        await refreshSupabaseSession();
        addToast('Account created! Check your email if confirmation is enabled.');
      }
    } catch (err) {
      addToast(
        err instanceof Error ? err.message : 'Authentication failed',
        'error'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    await client.auth.signOut();
    await refreshSupabaseSession();
    addToast('Signed out · Switched to Local Café Mode', 'info');
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-cafe-in">
      <div>
        <h1 className="font-serif text-3xl sm:text-4xl font-bold text-cafe-text">
          Authentication &amp; Cloud Synchronisation
        </h1>
        <p className="text-sm text-cafe-muted">
          Private personal data architecture · Honest local persistence &amp; Supabase
          PostgreSQL sync
        </p>
      </div>

      {/* Honest Mode Card */}
      <div className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-cafe-vanilla flex items-center justify-center text-cafe-coffee shrink-0">
            {storageMode === 'supabase' ? (
              <Cloud className="w-5 h-5 text-emerald-700" />
            ) : (
              <Database className="w-5 h-5" />
            )}
          </div>
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-cafe-bg border border-cafe-border px-2.5 py-0.5 text-[11px] font-bold text-cafe-coffee">
              Current Active Mode:{' '}
              {storageMode === 'supabase'
                ? 'Supabase Cloud Synced'
                : 'Local Café Mode (IndexedDB)'}
            </span>
            <h2 className="font-serif text-2xl font-bold text-cafe-text">
              {storageMode === 'supabase'
                ? `Signed in as ${supabaseUser?.email}`
                : 'Persistent Local Browser Storage Active'}
            </h2>
            <p className="text-xs text-cafe-muted leading-relaxed">
              {supabaseConfigured
                ? 'Supabase credentials detected! Sign in below to sync your recipes, journal snapshots, pantry batches, and meal plans privately under Row Level Security.'
                : 'Supabase credentials are not yet configured in .env.local. My Shake Lab never pretends cloud sync is active when unconfigured—all your work is safely persisted in this browser’s IndexedDB and can be exported or migrated to Supabase anytime.'}
            </p>
          </div>
        </div>

        {!supabaseConfigured && (
          <div className="rounded-2xl bg-[#FCF9F5] border border-cafe-border p-4 space-y-2 text-xs text-cafe-text">
            <p className="font-bold text-cafe-coffee">
              How to Enable Supabase Cloud Sync &amp; Auth:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-cafe-muted">
              <li>
                Create a Supabase project and run{' '}
                <code className="bg-white px-1.5 py-0.5 rounded border border-cafe-border">
                  supabase/migrations/0001_my_shake_lab_schema.sql
                </code>{' '}
                in the SQL Editor.
              </li>
              <li>
                Copy <code className="bg-white px-1 rounded">.env.example</code> to{' '}
                <code className="bg-white px-1 rounded">.env.local</code> and add{' '}
                <code className="bg-white px-1 rounded">NEXT_PUBLIC_SUPABASE_URL</code>{' '}
                and{' '}
                <code className="bg-white px-1 rounded">
                  NEXT_PUBLIC_SUPABASE_ANON_KEY
                </code>
                .
              </li>
              <li>
                Restart the server, sign in on this page, and click{' '}
                <strong>Push Local Data to Supabase</strong> to migrate seamlessly!
              </li>
            </ol>
          </div>
        )}

        {supabaseConfigured && supabaseUser && (
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              disabled={isSyncingCloud}
              onClick={() => syncToSupabaseCloud()}
              className="inline-flex items-center gap-2 rounded-2xl bg-cafe-coffee text-white px-5 py-2.5 text-xs font-semibold hover:bg-[#46342A] disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`}
              />
              <span>
                {isSyncingCloud
                  ? 'Syncing to Supabase...'
                  : 'Push Local Café Records to Supabase'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-cafe-border px-4 py-2.5 text-xs font-semibold text-cafe-text hover:bg-cafe-bg"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

      {/* Supabase Sign In / Sign Up Form (shown when configured and signed out) */}
      {supabaseConfigured && !supabaseUser && (
        <form
          onSubmit={handleAuthSubmit}
          className="rounded-3xl bg-white border border-cafe-border p-6 shadow-cafe space-y-4"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-cafe-latte" />
              <h3 className="font-serif text-xl font-bold text-cafe-text">
                {mode === 'signin'
                  ? 'Sign In to Your Private Café'
                  : 'Create Private Café Account'}
              </h3>
            </div>
            <div className="inline-flex rounded-xl border border-cafe-border bg-cafe-bg p-1 text-xs">
              <button
                type="button"
                onClick={() => setMode('signin')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  mode === 'signin' ? 'bg-white text-cafe-coffee' : 'text-cafe-muted'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode('signup')}
                className={`px-3 py-1 rounded-lg font-semibold ${
                  mode === 'signup' ? 'bg-white text-cafe-coffee' : 'text-cafe-muted'
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-cafe-border px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-2xl bg-cafe-coffee text-white text-sm font-semibold hover:bg-[#46342A] disabled:opacity-50"
          >
            {loading
              ? 'Authenticating...'
              : mode === 'signin'
              ? 'Sign In & Sync'
              : 'Create Account'}
          </button>

          <p className="text-[11px] text-cafe-muted flex items-center gap-1.5 justify-center">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>
              Row Level Security (RLS) isolates every table to your authenticated user ID
            </span>
          </p>
        </form>
      )}
    </div>
  );
}
