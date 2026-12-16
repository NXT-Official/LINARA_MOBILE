import { useQuery } from "@tanstack/react-query";

import { useT } from "@/lib/i18n/locale-context";
import { initialsOf, livingKey } from "@/lib/member-header";
import { firstNameOf } from "@/lib/names";
import { useSession } from "@/lib/session-context";
import { getMyEmployments } from "@/services/api/employment";
import { getMyHelperProfile } from "@/services/api/helper-profile";
import { getMyTermsOnFile } from "@/services/api/record";
import { useWorkplaces } from "@/hooks/use-workplaces";

export type MemberHeaderData = {
  /** The household she is looking at (the one she picked, or her home one). */
  householdName: string | null;
  /** Her station in that household ("Laundry"). */
  job: string | null;
  /** "Stay-in" or "Stay-out", in her language. */
  living: string | null;
  fullName: string | null;
  /** Her given name, without a title ("Kuya Marito" is "Marito"). */
  firstName: string | null;
  /** "CA"; "?" when there is no name. */
  initials: string;
  /** No member phone field exists in the profile or services yet, so this is null. */
  phone: string | null;
  /** True only until the first answers are in; saved answers count as in. */
  loading: boolean;
};

/**
 * What the green header and the account sheet show about her, from reads the
 * tabs already make (same query keys, so they cost no extra request): her
 * helper profile, her employments and the terms on file. A value that is not
 * known is null and left out, never a placeholder word.
 */
export function useMemberHeader(): MemberHeaderData {
  const t = useT();
  const { session } = useSession();

  const profileQuery = useQuery({ queryKey: ["my-helper-profile"], queryFn: getMyHelperProfile });
  const profile = profileQuery.data;
  const employmentsQuery = useQuery({
    queryKey: ["my-employments", session?.user.id],
    queryFn: getMyEmployments,
    enabled: Boolean(session),
  });
  const helperId = profile?.id ?? null;
  const termsQuery = useQuery({
    queryKey: ["terms-on-file", helperId],
    queryFn: () => getMyTermsOnFile(helperId as string),
    enabled: Boolean(helperId),
  });
  const places = useWorkplaces(profile?.householdId ?? null);

  const active = (employmentsQuery.data ?? []).find((e) => e.status === "ACTIVE");
  const picked = places.multi && places.house !== "all" ? places.houseName(places.house) : null;
  const householdName = picked ?? active?.householdName ?? null;

  const station = profile?.station?.trim();
  const key = livingKey(termsQuery.data?.employment);
  const fullName = profile?.name?.trim() ? profile.name.trim() : null;

  return {
    householdName: householdName?.trim() ? householdName.trim() : null,
    job: station ? station : null,
    living: key ? t(key) : null,
    fullName,
    firstName: fullName ? firstNameOf(fullName) : null,
    initials: initialsOf(fullName),
    phone: null,
    loading: profileQuery.isLoading || employmentsQuery.isLoading || termsQuery.isLoading,
  };
}
