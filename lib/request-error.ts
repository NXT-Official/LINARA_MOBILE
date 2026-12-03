import { formatPeso } from "./format";
import { tr, type MessageKey } from "./i18n/instance";
import { VALE_MAX } from "./vale-amount";

/**
 * What a helper reads when a request she sent (vale, leave) didn't go
 * through. The server and the network answer in English ("TypeError: Network
 * request failed", "Not enough rest owed: ..."), so the screen never shows
 * them as they are (QA LM-16, F-LM-003).
 */

const OFFLINE_SEND: MessageKey = "requestError.offline";

/** The no-internet message, in the language she is using now. */
export const offlineSendText = (): string => tr(OFFLINE_SEND);

const NOT_SENT: MessageKey = "requestError.notSent";
const SAVE_FAILED: MessageKey = "requestError.saveFailed";

/** The database's refusal while staff pay & HR is held (trigger `pay_hr_switch`). */
export const PAY_HR_HOLD = /pay and hr features are temporarily disabled/i;

const NETWORK = /network request failed|failed to fetch|fetch failed|timed? ?out|load failed/i;

/**
 * The database cancelling a query that ran too long ("canceling statement due
 * to statement timeout"). The phone reached the server, so it is not "no
 * internet", and it matches the NETWORK words only by the word "timeout".
 */
const STATEMENT_TIMEOUT = /statement timeout/i;

/** No answer at all: the phone could not reach the server, or it never replied. */
const isNetworkFailure = (text: string): boolean =>
  !STATEMENT_TIMEOUT.test(text) && NETWORK.test(text);

/**
 * The database refusing a vale amount outside 0 to 100,000 (constraint
 * `vales_amount_range`, ../LINARA/supabase/fix-vale-integrity.sql). A vale is
 * only refused for being too large here: the form already blocks 0 and below.
 */
const VALE_AMOUNT_REFUSED = /vales_amount_range/i;

/** Known server refusals, in the helper's words. First match wins. */
const KNOWN: { match: RegExp; text: MessageKey }[] = [
  // request_leave, cancel_leave_request (../LINARA/supabase/add-leave.sql)
  {
    match: /not enough rest owed/i,
    text: "requestError.notEnoughRestOwed",
  },
  {
    match: /not enough service incentive leave/i,
    text: "requestError.notEnoughSil",
  },
  {
    match: /service incentive leave starts after one year/i,
    text: "requestError.silNotYet",
  },
  {
    match: /new service year starts/i,
    text: "requestError.newServiceYear",
  },
  { match: /already passed/i, text: "requestError.datePassed" },
  { match: /overlaps/i, text: "requestError.overlaps" },
  { match: /rest off on/i, text: "requestError.restOffThatDay" },
  { match: /at most 90 days/i, text: "requestError.max90" },
  { match: /all rest days/i, text: "requestError.allRestDays" },
  {
    match: /last day must be on or after/i,
    text: "requestError.lastBeforeFirst",
  },
  {
    match: /shift hours are not set/i,
    text: "requestError.noShiftHours",
  },
  { match: /already started/i, text: "requestError.alreadyStarted" },
  {
    match: /already on a payslip/i,
    text: "requestError.onPayslip",
  },
  { match: /request was already/i, text: "requestError.alreadyDecided" },
  // refuse_while_pay_hr_off() (../LINARA/supabase/add-pay-hr-switch.sql): the
  // staff pay & HR hold. Not shown raw: it is English, and it names features
  // a helper never asked for.
  { match: PAY_HR_HOLD, text: "requestError.payHrHold" },
];

/**
 * What she reads when saving her payout account failed. Her GCash or Maya is
 * NOT part of the pay & HR hold (../LINARA/supabase/separate-gcash-from-pay-hr.sql),
 * so the hold's wording reaching her means that SQL is not applied on the
 * database she is using. She reads a translated sentence either way. The
 * app's own number check (already in her language) passes through; any other
 * message is the server's English (a row-level-security refusal, a statement
 * timeout) and is never shown, only "couldn't save, try again".
 */
export function payoutSaveErrorMessage(raw: string | null | undefined): string {
  const text = (raw ?? "").trim();
  if (PAY_HR_HOLD.test(text)) return tr("requestError.payHrHold");
  if (isNetworkFailure(text)) return tr(OFFLINE_SEND);
  if (text === "") return tr(NOT_SENT);
  if (text === tr("serviceError.mobileNumber")) return text;
  return tr(SAVE_FAILED);
}

export function requestErrorMessage(raw: string | null | undefined, offline: boolean): string {
  if (offline) return tr(OFFLINE_SEND);
  const text = (raw ?? "").trim();
  if (text === "") return tr(NOT_SENT);
  if (isNetworkFailure(text)) return tr(OFFLINE_SEND);
  if (VALE_AMOUNT_REFUSED.test(text)) return tr("pay.valeTooLarge", { max: formatPeso(VALE_MAX) });
  return tr(KNOWN.find((k) => k.match.test(text))?.text ?? NOT_SENT);
}
