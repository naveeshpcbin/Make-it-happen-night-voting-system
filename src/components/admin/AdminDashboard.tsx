"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  Check,
  Copy,
  FileCheck2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Menu,
  ScrollText,
  Settings,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";
import type {
  AdminOverviewData,
  AuditLogRecord,
  BallotRecord,
  EventAccessCodeRecord,
  LeaderboardEntry,
  ParticipantRecord,
  VoterRecord,
  VotingStatus,
} from "@/types/voting";
import { OverviewSection } from "./OverviewSection";
import { ParticipantsSection } from "./ParticipantsSection";
import { VotersSection } from "./VotersSection";
import { AccessCodesSection } from "./AccessCodesSection";
import { BallotValidationSection } from "./BallotValidationSection";
import { LeaderboardSection } from "./LeaderboardSection";
import { AuditLogsSection } from "./AuditLogsSection";
import { EventSettingsSection } from "./EventSettingsSection";
import { ClearVotesModal } from "./ClearVotesModal";

interface AdminDashboardProps {
  adminEmail: string;
}

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "participants", label: "Participant Management", icon: Users },
  { id: "voters", label: "Voter Management", icon: UserCheck },
  { id: "codes", label: "Access Code Management", icon: KeyRound },
  { id: "ballots", label: "Ballot Validation", icon: FileCheck2 },
  { id: "leaderboard", label: "Leaderboard", icon: Trophy },
  { id: "audit", label: "Audit Logs", icon: ScrollText },
  { id: "settings", label: "Event Settings", icon: Settings },
] as const;

export function AdminDashboard({ adminEmail }: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [copiedVoteLink, setCopiedVoteLink] = useState(false);

  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [participants, setParticipants] = useState<ParticipantRecord[]>([]);
  const [voters, setVoters] = useState<VoterRecord[]>([]);
  const [activeEventCode, setActiveEventCode] = useState<EventAccessCodeRecord | null>(null);
  const [codeHistory, setCodeHistory] = useState<EventAccessCodeRecord[]>([]);
  const [ballots, setBallots] = useState<BallotRecord[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [acceptedBallotsCount, setAcceptedBallotsCount] = useState(0);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [clearingVotes, setClearingVotes] = useState(false);
  const [clearError, setClearError] = useState<string | null>(null);
  const [clearBanner, setClearBanner] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    const [ovRes, pRes, vRes, cRes, bRes, lRes, aRes] = await Promise.all([
      fetch("/api/admin/overview", { cache: "no-store" }),
      fetch("/api/admin/participants", { cache: "no-store" }),
      fetch("/api/admin/voters", { cache: "no-store" }),
      fetch("/api/admin/codes", { cache: "no-store" }),
      fetch("/api/admin/ballots", { cache: "no-store" }),
      fetch("/api/admin/leaderboard", { cache: "no-store" }),
      fetch("/api/admin/audit-logs", { cache: "no-store" }),
    ]);

    if (ovRes.status === 401 || ovRes.status === 403) {
      router.replace("/admin/login");
      return;
    }

    const [ovData, pData, vData, cData, bData, lData, aData] = await Promise.all([
      ovRes.ok ? ovRes.json() : null,
      pRes.ok ? pRes.json() : null,
      vRes.ok ? vRes.json() : null,
      cRes.ok ? cRes.json() : null,
      bRes.ok ? bRes.json() : null,
      lRes.ok ? lRes.json() : null,
      aRes.ok ? aRes.json() : null,
    ]);

    if (ovData) setOverview(ovData);
    if (pData?.participants) setParticipants(pData.participants);
    if (vData?.voters) setVoters(vData.voters);
    if (cData) {
      setActiveEventCode(cData.activeEventCode ?? null);
      setCodeHistory(cData.codes ?? []);
    }
    if (bData?.ballots) setBallots(bData.ballots);
    if (lData?.leaderboard) {
      setLeaderboard(lData.leaderboard);
      setAcceptedBallotsCount(lData.acceptedBallotsCount ?? 0);
    }
    if (aData?.logs) setAuditLogs(aData.logs);
  }, [router]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      .channel("my2027-admin-live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "ballots" },
        () => {
          loadAll();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voters" },
        () => {
          loadAll();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "voting_access_codes" },
        () => {
          loadAll();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "participants" },
        () => {
          loadAll();
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "event_settings" },
        () => {
          loadAll();
        },
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "admin_audit_logs" },
        () => {
          loadAll();
        },
      )
      .subscribe((status) => {
        setRealtimeConnected(status === "SUBSCRIBED");
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadAll]);

  async function handleChangeVotingStatus(status: VotingStatus) {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ voting_status: status }),
    });
    if (res.ok) {
      await loadAll();
    }
  }

  async function handleCopyPublicLink() {
    const url = `${window.location.origin}/vote`;
    await navigator.clipboard.writeText(url);
    setCopiedVoteLink(true);
    setTimeout(() => setCopiedVoteLink(false), 2000);
  }

  async function handleSignOut() {
    const supabase = createBrowserSupabaseClient();
    await supabase.auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  }

  async function handleConfirmClearVotes() {
    setClearingVotes(true);
    setClearError(null);
    setClearBanner(null);
    try {
      const res = await fetch("/api/admin/reset-votes", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setClearError(data.error || "Unable to clear voted details.");
        return;
      }
      setClearModalOpen(false);
      setClearBanner(
        `Cleared ${data.cleared_ballots ?? 0} voted record(s). Voting is now open for all users from scratch.`,
      );
      await loadAll();
    } catch {
      setClearError("Network error while clearing voted details.");
    } finally {
      setClearingVotes(false);
    }
  }

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="flex min-h-screen bg-navy-void text-ink">
      <aside className="no-print hidden w-[260px] shrink-0 flex-col border-r border-glass-border bg-navy-surface lg:flex">
        <div className="border-b border-glass-border p-5">
          <div className="font-mono text-[11px] uppercase tracking-wider text-cyan-live">
            My 2027 · Command Center
          </div>
          <div className="mt-1 font-display text-lg text-ink">
            Make It Happen Night
          </div>
          <div className="mt-2 truncate text-xs text-ink-subtle">{adminEmail}</div>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="Administrator sections">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 rounded-xl px-3.5 text-left text-sm font-medium transition-colors ${
                  active
                    ? "border border-star-gold/40 bg-star-gold/15 text-star-light"
                    : "border border-transparent text-ink-muted hover:bg-surface-container hover:text-ink"
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-star-gold" : "text-ink-subtle"
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="space-y-2 border-t border-glass-border p-3">
          <button
            type="button"
            onClick={handleCopyPublicLink}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-glass-border-strong bg-surface-container px-3 text-xs font-semibold text-ink hover:bg-surface-high"
          >
            {copiedVoteLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-verify" />
                Copied /vote Link
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-cyan-live" />
                Copy Voting Link
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl border border-glass-border px-3 text-xs font-medium text-ink-muted hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col border-r border-glass-border-strong bg-navy-surface p-4">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-live">My 2027 Admin</div>
                <div className="text-xs text-ink-subtle">{adminEmail}</div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-glass-border bg-surface-container"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium ${
                      active
                        ? "bg-star-gold/15 text-star-light"
                        : "text-ink-muted hover:bg-surface-container"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-4 flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-glass-border text-xs text-ink-muted"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print flex items-center justify-between gap-3 border-b border-glass-border bg-navy-surface/80 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-glass-border bg-surface-container lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="font-display text-xl text-ink">{activeNav.label}</h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-glass-border bg-surface-container px-3 py-1 text-xs text-ink-muted sm:inline-flex">
              <Activity
                className={`h-3.5 w-3.5 ${
                  realtimeConnected ? "text-emerald-verify" : "text-ink-subtle"
                }`}
              />
              {realtimeConnected ? "Live Updates On" : "Syncing"}
            </span>
            <button
              type="button"
              onClick={handleCopyPublicLink}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-glass-border-strong bg-surface-container px-3 text-xs font-semibold text-ink lg:hidden"
            >
              <Copy className="h-3.5 w-3.5 text-cyan-live" />
              {copiedVoteLink ? "Copied" : "/vote Link"}
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 lg:p-8">
          {clearBanner && (
            <div className="mb-4 rounded-xl border border-emerald-verify/40 bg-emerald-verify/10 px-4 py-3 text-sm text-emerald-verify">
              {clearBanner}
            </div>
          )}
          {activeTab === "overview" && (
            <OverviewSection
              overview={overview}
              realtimeConnected={realtimeConnected}
              onChangeVotingStatus={handleChangeVotingStatus}
              onNavigateTab={setActiveTab}
              onRequestClearVotes={() => {
                setClearError(null);
                setClearModalOpen(true);
              }}
            />
          )}
          {activeTab === "participants" && (
            <ParticipantsSection participants={participants} onRefresh={loadAll} />
          )}
          {activeTab === "voters" && (
            <VotersSection
              voters={voters}
              participants={participants}
              onRefresh={loadAll}
              onOpenCodesTab={() => setActiveTab("codes")}
            />
          )}
          {activeTab === "codes" && (
            <AccessCodesSection
              activeEventCode={activeEventCode}
              codeHistory={codeHistory}
              votingStatus={overview?.votingStatus ?? "draft"}
              onRefresh={loadAll}
            />
          )}
          {activeTab === "ballots" && (
            <BallotValidationSection
              ballots={ballots}
              onRefresh={loadAll}
              onRequestClearVotes={() => {
                setClearError(null);
                setClearModalOpen(true);
              }}
            />
          )}
          {activeTab === "leaderboard" && (
            <LeaderboardSection
              leaderboard={leaderboard}
              acceptedBallotsCount={acceptedBallotsCount}
              onRequestClearVotes={() => {
                setClearError(null);
                setClearModalOpen(true);
              }}
            />
          )}
          {activeTab === "audit" && <AuditLogsSection logs={auditLogs} />}
          {activeTab === "settings" && (
            <EventSettingsSection
              settings={overview?.settings ?? null}
              onRefresh={loadAll}
              onNavigateTab={setActiveTab}
            />
          )}
        </main>
      </div>

      <ClearVotesModal
        open={clearModalOpen}
        busy={clearingVotes}
        error={clearError}
        onCancel={() => setClearModalOpen(false)}
        onConfirm={handleConfirmClearVotes}
      />
    </div>
  );
}
