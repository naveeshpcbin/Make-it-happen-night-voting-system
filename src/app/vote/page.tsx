import { cookies } from "next/headers";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import {
  VOTER_SESSION_COOKIE,
  hashDeviceToken,
  verifySignedDeviceToken,
} from "@/lib/http/voter-session";
import type { PublicVotingState } from "@/types/voting";
import { VotingPortal } from "@/components/vote/VotingPortal";

export const dynamic = "force-dynamic";

export default async function VotePage() {
  const fallbackState: PublicVotingState = {
    event_title: "My 2027 – Make It Happen Night",
    portal_title: "My 2027 – Official Voting Portal",
    portal_subtitle:
      "Recognise creativity, clarity and the effort behind every presentation.",
    description: "",
    voting_instructions:
      "Enter the event access code provided by the administrator, assign 3 Stars (1st preference), 2 Stars (2nd preference), and 1 Star (3rd preference) to three different participants, then review and confirm your submission.",
    voting_status: "draft",
    voting_start_at: null,
    voting_end_at: null,
    is_voting_open: false,
    has_already_voted: false,
  };

  let state = fallbackState;
  try {
    const cookieStore = await cookies();
    const rawToken = verifySignedDeviceToken(
      cookieStore.get(VOTER_SESSION_COOKIE)?.value,
    );
    const deviceTokenHash = rawToken ? hashDeviceToken(rawToken) : null;

    const supabase = await createServerSupabaseClient();
    const { data } = await supabase.rpc("get_public_voting_state", {
      p_device_token_hash: deviceTokenHash,
    });
    if (data) {
      state = data as PublicVotingState;
    }
  } catch {
    // Use fallback state if env/DB temporarily unreachable
  }

  return <VotingPortal initialState={state} />;
}
