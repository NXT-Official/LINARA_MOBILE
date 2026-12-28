import { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  View,
  type TextInput as NativeTextInput,
} from "react-native";
import { Redirect, router } from "expo-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useBackToClose } from "@/hooks/use-back-to-close";
import { inviteCodeFieldProps, useInviteCheck } from "@/hooks/use-invite-check";
import { useT } from "@/lib/i18n/locale-context";
import { HR_SECTION_ENABLED } from "@/lib/hr-section";
import { INVITE_CODE_LENGTH, inviteCodeFromInput } from "@/lib/invite-code";
import { cleanNoticeText, noticeHasReason } from "@/lib/notice-reason";
import { KeyboardScrollView } from "@/components/ui/keyboard-screen";
import { colors, space, type } from "@/lib/theme";
import { formatDateFil, formatHoursMinutes, formatShiftTime } from "@/lib/format";
import {
  buildRecordRows,
  formatMoney,
  joinRange,
  livingArrangementKey,
  type RecordRowInput,
} from "@/lib/record-rows";
import {
  leaveTakenText,
  recordShareText,
  restTakenMinutes,
  summarizeLeave,
  summarizePay,
} from "@/lib/record";
import { useSession } from "@/lib/session-context";
import { toIsoDate } from "@/lib/datetime-fields";
import { dayNames } from "@/lib/week";
import { getMyEmployments, type Employment } from "@/services/api/employment";
import { getMyLeave } from "@/services/api/leave";
import { giveNotice, withdrawNotice } from "@/services/api/pay-periods";
import { getMyPayslips } from "@/services/api/payslips";
import { getMyRestOffRequests } from "@/services/api/rest-off";
import {
  flagMyTerms,
  getMyTasksDone,
  getMyTermsOnFile,
  type TermsFlagField,
} from "@/services/api/record";
import { getMyCoveredTeams, getMyWorkplaces } from "@/services/api/workplaces";
import { loadRecordPdfInput, shareRecordPdf } from "@/services/record-export";
import { MemberHeader } from "@/components/features/shell/member-header";
import { PaymentConfirmations } from "@/components/features/pay/payment-confirmations";
import { DateTimeField } from "@/components/ui/date-time-field";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Card } from "@/components/ui/card";
import { HelpStrip } from "@/components/ui/help-strip";
import { HelpTip } from "@/components/ui/help-tip";
import { PrimaryButton } from "@/components/ui/primary-button";
import { RecordRow } from "@/components/ui/record-row";
import { TextField } from "@/components/ui/text-field";
import { Text } from "@/components/ui/text";
import { Skeleton } from "@/components/ui/skeleton";
import { LoadError } from "@/components/ui/load-error";
import { usePullRefresh } from "@/hooks/use-pull-refresh";
import type { MessageKey } from "@/lib/i18n/instance";

const FLAG_FIELDS: { value: TermsFlagField; label: MessageKey }[] = [
  { value: "wage", label: "record.flagWage" },
  { value: "shift", label: "record.flagShift" },
  { value: "restDay", label: "record.flagRestDay" },
  { value: "station", label: "record.flagStation" },
  { value: "employment", label: "record.flagEmployment" },
  { value: "other", label: "record.flagOther" },
];

const shortDate = formatDateFil;
/** A "YYYY-MM-DD" column as that calendar day on the phone. */
const calendarDate = (ymd: string) => {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
};
/** A timestamp, or a "YYYY-MM-DD" date read as that calendar day on the phone. */
const asDay = (value: string) => (value.length === 10 ? calendarDate(value) : new Date(value));
const longDate = (value: string) => formatDateFil(asDay(value));

/**
 * My Record (concept doc §6, "the line that flips the app"): the terms the
 * household has on file, her work and pay in plain numbers, and a way to share
 * it. The test the concept sets: would she open this on her day off?
 *
 * It covers every household she has worked for (../LINARA/KNOWN_GAPS.md O4).
 * The current one gets the full view, with the flag and the PDF. Households
 * she has left keep a PDF each, read from the records they kept. Between
 * households this is the only tab that opens, and it's where she joins the
 * next one with an invite code.
 */
export default function RecordScreen() {
  const t = useT();
  const { session } = useSession();
  const employmentsQuery = useQuery({
    queryKey: ["my-employments", session?.user.id],
    queryFn: getMyEmployments,
    enabled: Boolean(session),
  });
  const current = (employmentsQuery.data ?? []).find((e) => e.status === "ACTIVE") ?? null;
  // HR hidden (lib/hr-section.ts): only joining a household is left here.
  if (!HR_SECTION_ENABLED) {
    if (current) return <Redirect href="/(app)/today" />;
    return (
      <View style={styles.screen}>
        <MemberHeader title={t("record.household")} />
        <RecordContent />
      </View>
    );
  }
  return (
    <View style={styles.screen}>
      <MemberHeader
        title={t("tabs.record")}
        accent={t("shell.accentRecord")}
        tip={{
          title: t("tabs.record"),
          body: current ? t("record.angTrabahoAtSahodMo") : t("record.nanditoPaRinAngRecord"),
          label: t("shell.tipLabel", { title: t("tabs.record") }),
        }}
      />
      <RecordContent />
    </View>
  );
}

function RecordContent() {
  const { session } = useSession();
  const scrollRef = useRef<ScrollView>(null);
  const pull = usePullRefresh();
  const t = useT();
  const employmentsQuery = useQuery({
    queryKey: ["my-employments", session?.user.id],
    queryFn: getMyEmployments,
    enabled: Boolean(session),
  });
  const employments = employmentsQuery.data ?? [];
  const current = employments.find((e) => e.status === "ACTIVE") ?? null;
  const past = employments.filter((e) => e.status === "INACTIVE");

  return (
    <KeyboardScrollView
      ref={scrollRef}
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      refreshControl={pull.control}
    >
      {employmentsQuery.isLoading ? (
        <Skeleton header={false} lines={4} />
      ) : employmentsQuery.isError && !employmentsQuery.data ? (
        <LoadError
          message={t("record.hindiMaLoadAngRecord")}
          onRetry={() => void employmentsQuery.refetch()}
          retrying={employmentsQuery.isFetching}
        />
      ) : (
        <>
          {/* A failed refresh over the copy kept on the phone (lib/query-persist.ts). */}
          {employmentsQuery.isError ? (
            <Text style={styles.savedNote}>
              {t("record.offlineSaved", {
                date: shortDate(new Date(employmentsQuery.dataUpdatedAt)),
              })}
            </Text>
          ) : null}
          {HR_SECTION_ENABLED ? <PaymentConfirmations /> : null}
          {current ? <CurrentRecord employment={current} /> : <JoinHouseholdCard />}
          {HR_SECTION_ENABLED && past.length > 0 ? <PastEmployments past={past} /> : null}
        </>
      )}
    </KeyboardScrollView>
  );
}

/** No current household: how she gets her next one. */
function JoinHouseholdCard() {
  const t = useT();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<NativeTextInput>(null);
  const { checking, check } = useInviteCheck();

  // Same as the sign-up code step: the code is looked up here, and the terms
  // page opens only for one that resolved (QA 2026-12-02 F-03).
  const submit = async () => {
    const result = await check(
      code,
      t("record.kailanganCharactersAngInviteCode", { INVITE_CODE_LENGTH }),
    );
    // Busy: a lookup is already out. Stale: she left, or asked again, while it ran.
    if (result.status === "busy" || result.status === "stale") return;
    if (result.status === "error") {
      setError(result.message);
      inputRef.current?.focus();
      return;
    }
    setError(null);
    router.push({ pathname: "/(auth)/review-terms", params: { code } });
  };

  return (
    <Card style={styles.cardBody} testID="record-join-card">
      <CardTitle
        title={t("record.walaKangHouseholdNgayon")}
        tip={t("record.kapagMayBagoKangEmployer")}
      />
      <TextField
        label={t("record.inviteCode")}
        value={code}
        inputRef={inputRef}
        onChangeText={(text) => {
          setCode(inviteCodeFromInput(text));
          setError(null);
        }}
        error={error}
        hint={t("record.6NaLetraAtNumero")}
        {...inviteCodeFieldProps}
        editable={!checking}
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <PrimaryButton
        label={t("record.tingnanAngTerms")}
        onPress={() => void submit()}
        loading={checking}
        disabled={!code}
      />
    </Card>
  );
}

/** Households she has left, each with the record they kept, as a PDF. */
function PastEmployments({ past }: { past: Employment[] }) {
  const t = useT();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [failedId, setFailedId] = useState<string | null>(null);

  const download = async (employment: Employment) => {
    setBusyId(employment.helperId);
    setFailedId(null);
    try {
      await shareRecordPdf(await loadRecordPdfInput(employment));
    } catch {
      setFailedId(employment.helperId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Card style={styles.cardBody}>
      <CardTitle title={t("record.mgaDatingTrabaho")} tip={t("record.angRecordNaItinagoNg")} />
      {past.map((e, i) => (
        <View key={e.helperId} style={[styles.pastItem, i > 0 && styles.pastDivider]}>
          <Text style={styles.pastTitle}>{e.householdName ?? t("record.household")}</Text>
          <Text style={styles.pastMeta}>
            {e.station} · {shortDate(asDay(e.startedAt))} –{" "}
            {e.endedOn ? shortDate(calendarDate(e.endedOn)) : "—"}
          </Text>
          <PrimaryButton
            label={t("record.iDownloadAngRecordPdf")}
            variant="secondary"
            loading={busyId === e.helperId}
            disabled={busyId !== null && busyId !== e.helperId}
            onPress={() => void download(e)}
          />
          {failedId === e.helperId ? (
            <Text style={styles.error}>{t("record.hindiNagawaAngPdfSubukan")}</Text>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

/** Her current household: terms on file (with the flag), work and pay, and sharing. */
function CurrentRecord({ employment }: { employment: Employment }) {
  const t = useT();
  const helperId = employment.helperId;

  const termsQuery = useQuery({
    queryKey: ["terms-on-file", helperId],
    queryFn: () => getMyTermsOnFile(helperId),
  });
  // Every house she works in (LINARA add-shared-staff-and-places.sql), and
  // teams she also covers. Empty before that SQL: the single Team row stays.
  const workplacesQuery = useQuery({ queryKey: ["my-workplaces"], queryFn: getMyWorkplaces });
  const coversQuery = useQuery({ queryKey: ["my-covered-teams"], queryFn: getMyCoveredTeams });
  const workplaces = workplacesQuery.data ?? [];
  const payslipsQuery = useQuery({
    queryKey: ["payslips", helperId],
    queryFn: () => getMyPayslips(helperId),
  });
  const restQuery = useQuery({
    queryKey: ["rest-off-requests", helperId],
    queryFn: () => getMyRestOffRequests(helperId),
  });
  const doneQuery = useQuery({
    queryKey: ["tasks-done", helperId],
    queryFn: () => getMyTasksDone(helperId),
  });
  // Same key as My Pay's, so asking for leave there updates this.
  const leaveQuery = useQuery({
    queryKey: ["leave", helperId],
    queryFn: () => getMyLeave(helperId),
  });

  const [flagging, setFlagging] = useState(false);
  // Nothing is chosen until she chooses: a preselected option would let an
  // untouched form send a notice (QA 2026-12-02 F-02).
  const [field, setField] = useState<TermsFlagField | null>(null);
  const [note, setNote] = useState("");
  // Set the moment Send is accepted, before React re-renders the button as
  // busy, so a fast double tap cannot send twice.
  const sendingRef = useRef(false);
  const flagMutation = useMutation({
    mutationFn: () => flagMyTerms(helperId, field ?? "other", cleanNoticeText(note)),
    onSuccess: () => {
      setFlagging(false);
      setNote("");
      setField(null);
    },
    onSettled: () => {
      sendingRef.current = false;
    },
  });
  const canSendFlag = noticeHasReason(field, note);
  const sendFlag = () => {
    if (sendingRef.current || flagMutation.isPending) return;
    // The button is disabled without a reason; the handler refuses too.
    if (!canSendFlag) return;
    sendingRef.current = true;
    flagMutation.mutate();
  };
  // Not while Send is out: closing then would hide its result, and a reopened
  // form would sit on a locked Send. The sheet's scrim and Android Back both land here.
  const closeFlag = () => {
    if (flagMutation.isPending) return;
    setFlagging(false);
  };

  const terms = termsQuery.data;
  const loading = termsQuery.isLoading || payslipsQuery.isLoading || doneQuery.isLoading;
  const pay = summarizePay(payslipsQuery.data ?? []);
  const restTaken = restTakenMinutes(restQuery.data ?? []);
  const leave = leaveQuery.data ?? [];
  const leaveByYear = summarizeLeave(leave);

  const pdfMutation = useMutation({
    mutationFn: async () => {
      if (!terms) return;
      await shareRecordPdf({
        name: employment.name,
        householdName: employment.householdName,
        ...terms,
        tasksDone: doneQuery.data ?? 0,
        pay,
        restTaken,
        payslips: payslipsQuery.data ?? [],
        restOff: restQuery.data ?? [],
        leave,
        generatedAt: new Date(),
      });
    },
  });

  const share = () => {
    if (!terms) return;
    void Share.share({
      message: recordShareText({
        name: employment.name,
        station: terms.station,
        employment: terms.employment,
        recordSince: terms.recordSince,
        tasksDone: doneQuery.data ?? 0,
        pay,
        restTaken,
        leave,
      }),
    });
  };

  if (loading) {
    return <Skeleton header={false} lines={4} />;
  }
  if (!terms) {
    return (
      <LoadError
        message={t("record.hindiMaLoadAngRecord")}
        onRetry={() => void termsQuery.refetch()}
        retrying={termsQuery.isFetching}
      />
    );
  }

  const agreedInputs: RecordRowInput[] = [
    { id: "job", label: t("record.trabaho"), value: terms.station },
    {
      id: "homes",
      label: t("record.mgaBahay"),
      value:
        workplaces.length > 1
          ? workplaces
              .map((w) => (w.isHome ? t("record.ditoKaNakaEmploy", { name: w.name }) : w.name))
              .join(", ")
          : null,
    },
    {
      id: "team",
      label: t("record.team"),
      value: workplaces.some((w) => w.teamName)
        ? workplaces
            .filter((w) => w.teamName)
            .map((w) => (workplaces.length > 1 ? `${w.teamName} (${w.name})` : w.teamName))
            .join(", ")
        : terms.team,
    },
    {
      id: "covers",
      label: t("record.tumutulongDinSa"),
      value: (coversQuery.data ?? []).length > 0 ? (coversQuery.data ?? []).join(", ") : null,
    },
    {
      id: "labels",
      label: t("record.mgaLabel"),
      value: terms.labels.length > 0 ? terms.labels.join(", ") : null,
    },
    {
      id: "living",
      label: t("record.tirahan"),
      value: t(livingArrangementKey(terms.employment)),
    },
    {
      id: "shift",
      label: t("record.shift"),
      value: joinRange(formatShiftTime(terms.shiftStart), formatShiftTime(terms.shiftEnd)),
    },
    {
      id: "break",
      label: t("record.break"),
      value:
        terms.breakStart && terms.breakEnd
          ? joinRange(formatShiftTime(terms.breakStart), formatShiftTime(terms.breakEnd))
          : null,
    },
    { id: "restDay", label: t("record.restDay"), value: dayNames()[terms.weeklyRestDay] ?? null },
    { id: "monthly", label: t("record.sahodKadaBuwan"), value: formatMoney(terms.monthlyRate) },
    {
      id: "payday",
      label: t("record.sweldo"),
      value:
        terms.paydayInterval === "semi_monthly"
          ? t("record.dalawangBesesKadaBuwan")
          : t("record.isangBesesKadaBuwan"),
    },
  ];

  const workInputs: RecordRowInput[] = [
    { id: "since", label: t("record.nasaRecordMula"), value: longDate(terms.recordSince) },
    { id: "tasks", label: t("record.mgaNataposNaTask"), value: String(doneQuery.data ?? 0) },
    {
      id: "received",
      label: t("record.sahodNaNatanggap"),
      value: t("record.payslip", {
        paidCount: pay.paidCount,
        count: pay.paidCount,
        v2: formatMoney(pay.paidTotal) ?? "₱0",
      }),
    },
    {
      id: "last",
      label: t("record.hulingSahod"),
      value: pay.lastPaidAt ? longDate(pay.lastPaidAt) : null,
    },
    {
      id: "statutory",
      label: t("record.kinaltasParaSaSssPhilhealth"),
      value: formatMoney(pay.deductedStatutory),
    },
    { id: "rest", label: t("record.restNaNakuha"), value: formatHoursMinutes(restTaken) },
    ...(leaveByYear.length === 0
      ? [
          {
            id: "leave",
            label: t("record.leaveNaNakuha"),
            value: leaveTakenText(undefined),
          },
        ]
      : leaveByYear.map((y) => ({
          id: `leave-${y.year}`,
          label: t("record.leaveNaNakuha2", { year: y.year }),
          value: leaveTakenText(y.days),
        }))),
  ];

  return (
    <>
      <Card style={styles.cardBody}>
        <CardTitle
          title={t("record.mgaKondisyonNaNakaFile")}
          tip={t("record.itoAngRecordNgHousehold")}
          size="heading"
          testID="record-agreed-title"
        />
        <View>
          {buildRecordRows(agreedInputs).map((r) => (
            <RecordRow key={r.id} label={r.label} value={r.value} divider={r.divider} />
          ))}
        </View>

        {flagMutation.isSuccess && !flagging ? (
          <Text style={styles.sent}>{t("record.naipadalaMakikitaItoNgManager")}</Text>
        ) : null}

        {/* The wrapper keeps the old flag-open handle for the QA flows. */}
        <View testID="notice-flag-open">
          <HelpStrip
            testID="record-help-strip"
            label={t("record.mayMaliSabihinSaManager")}
            onPress={() => {
              // Never reset a send that is still out: the reset detaches it while
              // `sendingRef` stays locked, and its late success would close this form.
              if (!flagMutation.isPending) flagMutation.reset();
              setFlagging(true);
            }}
          />
        </View>
      </Card>

      <BottomSheet visible={flagging} onClose={closeFlag} title={t("record.alinAngMali")}>
        <View style={styles.flagForm} testID="notice-flag-form">
          <View style={styles.chips}>
            {FLAG_FIELDS.map((f) => {
              const selected = f.value === field;
              return (
                <Pressable
                  key={f.value}
                  testID={`notice-flag-option-${f.value}`}
                  onPress={() => setField(f.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[styles.chip, selected && styles.chipSelected]}
                >
                  <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                    {t(f.label)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextField
            label={t("record.anoAngTamaKungMeron")}
            value={note}
            onChangeText={setNote}
            placeholder={t("record.hal9000AngNapag")}
            hint={canSendFlag ? undefined : t("record.flagNeedsReason")}
            maxLength={300}
            multiline
            testID="notice-flag-note"
          />
          {flagMutation.isError ? (
            <Text style={styles.error}>{t("record.hindiNaipadalaSubukanUlit")}</Text>
          ) : null}
          <PrimaryButton
            label={t("record.ipadalaSaManager")}
            testID="notice-flag-send"
            loading={flagMutation.isPending}
            disabled={!canSendFlag}
            onPress={sendFlag}
          />
          <PrimaryButton
            label={t("record.huwagNa")}
            variant="secondary"
            testID="notice-flag-cancel"
            disabled={flagMutation.isPending}
            onPress={closeFlag}
          />
        </View>
      </BottomSheet>

      <Card style={styles.cardBody}>
        <CardTitle title={t("record.trabahoAtSahod")} />
        <View>
          {buildRecordRows(workInputs).map((r) => (
            <RecordRow key={r.id} label={r.label} value={r.value} divider={r.divider} />
          ))}
        </View>
      </Card>

      <Card style={styles.cardBody}>
        <PrimaryButton
          testID="record-download-pdf"
          label={t("record.iDownloadAngRecordKo")}
          loading={pdfMutation.isPending}
          onPress={() => {
            if (!pdfMutation.isPending) pdfMutation.mutate();
          }}
        />
        {pdfMutation.isError ? (
          <Text style={styles.error}>{t("record.hindiNagawaAngPdfSubukan")}</Text>
        ) : null}
        <PrimaryButton
          testID="record-share-text"
          label={t("record.ibahagiBilangText")}
          variant="secondary"
          onPress={share}
        />
        <Text style={[type.small, styles.footnote]}>{t("record.paraSaLoanVisaO")}</Text>
      </Card>

      <NoticeCard
        helperId={helperId}
        noticeLastDay={terms.noticeLastDay}
        noticeNote={terms.noticeNote}
      />
    </>
  );
}

/**
 * Her side of leaving: she tells the household her last day from here. The
 * manager then ends the employment on that day, which settles her final pay
 * and her open tasks; until then she can take the notice back.
 */
function NoticeCard({
  helperId,
  noticeLastDay,
  noticeNote,
}: {
  helperId: string;
  noticeLastDay: string | null;
  noticeNote: string | null;
}) {
  const t = useT();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [lastDay, setLastDay] = useState("");
  const [note, setNote] = useState("");
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["terms-on-file", helperId] });

  const give = useMutation({
    mutationFn: () => giveNotice(helperId, lastDay, note),
    onSuccess: async () => {
      setOpen(false);
      setNote("");
      await refresh();
    },
  });
  const withdraw = useMutation({
    mutationFn: () => withdrawNotice(helperId),
    onSuccess: refresh,
  });
  useBackToClose(open && !noticeLastDay, () => setOpen(false), give.isPending);

  if (noticeLastDay) {
    return (
      <Card style={styles.cardBody}>
        <CardTitle title={t("record.nagbigayKaNgAbiso")} />
        <Text style={[type.body, styles.muted]}>
          {t("record.noticeGiven", { date: longDate(noticeLastDay) })}
        </Text>
        {noticeNote ? <Text style={[type.body, styles.muted]}>“{noticeNote}”</Text> : null}
        <PrimaryButton
          label={t("record.bawiinAngAbiso")}
          variant="secondary"
          loading={withdraw.isPending}
          onPress={() => withdraw.mutate()}
        />
        {withdraw.isError ? (
          <Text style={styles.error}>{t("record.hindiNabawiSubukanUlit")}</Text>
        ) : null}
      </Card>
    );
  }

  if (!open) {
    return (
      <Card style={styles.cardBody}>
        <PrimaryButton
          testID="record-notice-open"
          label={t("record.aalisKaNaBaMagbigay")}
          variant="secondary"
          onPress={() => setOpen(true)}
        />
      </Card>
    );
  }

  const today = toIsoDate(new Date());
  return (
    <Card style={styles.cardBody}>
      <CardTitle
        title={t("record.magbigayNgAbiso")}
        tip={t("record.sabihinSaHouseholdKungKailan")}
      />
      <DateTimeField
        label={t("record.hulingArawNgTrabaho")}
        mode="date"
        value={lastDay}
        onChange={setLastDay}
        minimumIsoDate={today}
      />
      <TextField
        label={t("record.mensaheKungMeron")}
        value={note}
        onChangeText={setNote}
        placeholder={t("record.halUuwiNaAkoSa")}
        maxLength={300}
        multiline
      />
      {give.isError ? (
        <Text style={styles.error}>
          {give.error instanceof Error ? give.error.message : t("record.hindiNaipadalaSubukanUlit")}
        </Text>
      ) : null}
      <PrimaryButton
        label={t("record.ipadalaSaManager")}
        loading={give.isPending}
        disabled={!lastDay}
        onPress={() => give.mutate()}
      />
      <PrimaryButton
        label={t("record.huwagNa")}
        variant="quiet"
        disabled={give.isPending}
        onPress={() => setOpen(false)}
      />
    </Card>
  );
}

/** A card's title, with a "?" tip right after it when it has a longer explanation. */
function CardTitle({
  title,
  tip,
  size = "card",
  testID,
}: {
  title: string;
  tip?: string;
  size?: "card" | "heading";
  testID?: string;
}) {
  const t = useT();
  return (
    <View style={styles.titleRow}>
      <Text
        testID={testID}
        accessibilityRole="header"
        style={[size === "heading" ? type.sheetHeading : type.cardTitle, styles.title]}
      >
        {title}
      </Text>
      {tip ? (
        <HelpTip kind="question" label={t("shell.tipLabel", { title })} title={title} body={tip} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.sand },
  content: { padding: space.screenSide, gap: space.cardGap },
  savedNote: { ...type.small, color: colors.terracottaInk },
  cardBody: { gap: space.cardGap },
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flexShrink: 1, color: colors.ink },
  muted: { color: colors.mutedInk },
  sent: { ...type.small, color: colors.pineTeal },
  flagForm: { gap: 10 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: "center",
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.sand,
  },
  chipSelected: { backgroundColor: colors.pineTeal, borderColor: colors.pineTeal },
  chipText: { ...type.cardTitle, color: colors.ink },
  chipTextSelected: { color: colors.cardCream },
  error: { ...type.small, color: colors.terracottaInk },
  pastItem: { gap: 6, paddingTop: 4 },
  pastDivider: { borderTopWidth: 1, borderTopColor: colors.neutralTint, paddingTop: 12 },
  pastTitle: { ...type.item, color: colors.ink },
  pastMeta: { ...type.small, color: colors.mutedInk },
  footnote: { color: colors.mutedInk, textAlign: "center" },
});
