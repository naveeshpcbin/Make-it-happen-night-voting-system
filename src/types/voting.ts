export type EntityStatus = "active" | "inactive" | "archived";
export type VotingStatus = "draft" | "open" | "paused" | "closed";
export type AccessCodeStatus = "active" | "used" | "revoked" | "expired";
export type BallotStatus = "accepted" | "rejected" | "pending_review";

export interface PublicVotingState {
  event_title: string;
  portal_title: string;
  portal_subtitle: string;
  description: string;
  voting_instructions: string;
  voting_status: VotingStatus;
  voting_start_at: string | null;
  voting_end_at: string | null;
  is_voting_open: boolean;
  has_already_voted?: boolean;
}

export interface PublicNominee {
  id: string;
  display_name: string;
  presentation_title: string | null;
  sort_order: number;
}

export interface ParticipantRecord {
  id: string;
  display_name: string;
  presentation_title: string | null;
  status: EntityStatus;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface VoterRecord {
  id: string;
  full_name: string;
  email: string | null;
  participant_id: string | null;
  status: EntityStatus;
  has_voted: boolean;
  voted_at: string | null;
  created_at: string;
  updated_at: string;
  participant?: { id: string; display_name: string } | null;
  active_code?: {
    id: string;
    code_hint: string;
    status: AccessCodeStatus;
    created_at: string;
    expires_at: string | null;
  } | null;
  latest_code?: {
    id: string;
    code_hint: string;
    status: AccessCodeStatus;
    created_at: string;
    used_at: string | null;
    revoked_at: string | null;
  } | null;
}

export interface EventAccessCodeRecord {
  id: string;
  code_scope: "event" | "voter";
  code_hint: string;
  status: AccessCodeStatus;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  accepted_ballots?: number;
}

export interface LeaderboardEntry {
  rank: number;
  participant_id: string;
  display_name: string;
  presentation_title: string | null;
  status: EntityStatus;
  sort_order: number;
  three_star_votes: number;
  two_star_votes: number;
  one_star_votes: number;
  total_points: number;
}

export interface BallotRecord {
  id: string;
  voter_id: string | null;
  access_code_id: string | null;
  status: BallotStatus;
  attempt_type: string;
  validation_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_notes: string | null;
  ip_hash: string | null;
  user_agent: string | null;
  submitted_at: string;
  voter?: { id: string; full_name: string; email: string | null } | null;
  access_code?: { id: string; code_hint: string; status: AccessCodeStatus } | null;
  selections: Array<{
    id: string;
    stars: 1 | 2 | 3;
    participant_id: string;
    participant?: { id: string; display_name: string } | null;
  }>;
}

export interface AuditLogRecord {
  id: string;
  actor_user_id: string | null;
  actor_email: string | null;
  event_type: string;
  entity_type: string | null;
  entity_id: string | null;
  severity: "info" | "warning" | "security";
  details: Record<string, unknown>;
  created_at: string;
}

export interface EventSettingsRecord extends PublicVotingState {
  id: string;
  updated_at: string;
}

export interface AdminOverviewData {
  totalNominees: number;
  activeNominees: number;
  totalVoters: number;
  activeVoters: number;
  totalSubmittedBallots: number;
  validBallots: number;
  invalidBallots: number;
  pendingReviewBallots: number;
  usedAccessCodes: number;
  unusedAccessCodes: number;
  revokedAccessCodes: number;
  remainingVoters: number;
  completionPercentage: number;
  leadingNominees: LeaderboardEntry[];
  highestScore: number;
  votingStatus: VotingStatus;
  isVotingOpen: boolean;
  activeEventCode: EventAccessCodeRecord | null;
  settings: EventSettingsRecord;
}
