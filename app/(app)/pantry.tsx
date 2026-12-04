import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect } from "expo-router";

import { useBackToClose } from "@/hooks/use-back-to-close";
import { useT } from "@/lib/i18n/locale-context";
import { KeyboardScrollView } from "@/components/ui/keyboard-screen";
import { colors, space, type } from "@/lib/theme";
import { usePalengkeBudget } from "@/hooks/use-palengke-budget";
import { usePantryEdits } from "@/hooks/use-pantry-edits";
import { getMyHelperProfile, getMyPantryRole } from "@/services/api/helper-profile";
import { getPantryItems, PANTRY_CATEGORIES, type PantryCategory } from "@/services/api/pantry";
import {
  addGroceryItem,
  getGroceryItems,
  getLatestGroceryReceipt,
  recordGroceryReceipt,
  setGroceryItemBought,
  setGroceryItemCost,
  type GroceryItemRow,
} from "@/services/api/grocery";
import { completeTicket, getActivePalengkeTicket } from "@/services/api/tickets";
import { uploadEvidenceImage } from "@/services/media-upload";
import { enqueueSyncAction } from "@/services/sqlite-queue";
import { isOffline } from "@/lib/network";
import { noDataToShow } from "@/lib/query-state";
import { PantryStockList } from "@/components/features/pantry/pantry-stock-list";
import { BudgetBar } from "@/components/features/pantry/budget-bar";
import { PalengkeChecklist } from "@/components/features/pantry/palengke-checklist";
import { ReceiptCaptureCard } from "@/components/features/pantry/receipt-capture-card";
import { ReceiptSnapCard } from "@/components/features/pantry/receipt-snap-card";
import { ItemForm } from "@/components/features/pantry/item-form";
import { ListFilter, matchesQuery } from "@/components/features/pantry/list-filter";
import {
  CATEGORY_KEY,
  groupByPantryCategory,
  isSuggested,
  needsBuying,
  pantrySuggestions,
} from "@/lib/pantry";
import { MemberHeader } from "@/components/features/shell/member-header";
import { PantryLocked } from "@/components/features/pantry/pantry-locked";
import { useHouseholdPlan } from "@/hooks/use-household-plan";
import { featureOpen } from "@/lib/plan";
import { HouseSwitcher } from "@/components/features/workplace/house-switcher";
import { useWorkplaces } from "@/hooks/use-workplaces";
import { useGroceryRuns } from "@/hooks/use-grocery-runs";
import { RunCard } from "@/components/features/pantry/run-card";
import { LeadRunCard } from "@/components/features/pantry/lead-run-card";
import { NewRunForm } from "@/components/features/pantry/new-run-form";
import { PastRuns } from "@/components/features/pantry/past-runs";
import { startOfToday } from "@/lib/today";
import { Text } from "@/components/ui/text";
import { Card } from "@/components/ui/card";
import { HelpTip } from "@/components/ui/help-tip";
import { PantrySkeleton } from "@/components/features/pantry/pantry-skeleton";
import type { MessageKey } from "@/lib/i18n/instance";

type PalengkeFilter = "all" | "to_buy" | "bought";
type PantryFilter = "all" | "low" | PantryCategory;

const PALENGKE_CHIPS: { key: PalengkeFilter; label: MessageKey }[] = [
  { key: "all", label: "pantry.chipAll" },
  { key: "to_buy", label: "pantry.chipToBuy" },
  { key: "bought", label: "pantry.chipBought" },
];
const PANTRY_CHIPS: { key: PantryFilter; label: MessageKey }[] = [
  { key: "all", label: "pantry.chipAll" },
  { key: "low", label: "pantry.chipLow" },
  ...PANTRY_CATEGORIES.map((c) => ({ key: c, label: CATEGORY_KEY[c] })),
];

/**
 * Pantry & Palengke tab (roadmap Story 8). Stock monitor, the palengke,
 * and -- when the helper has an open Palengke Run ticket -- the receipt
 * capture step that completes it.
 *
 * The palengke (../LINARA/supabase/add-grocery-runs.sql): "Mga run" are
 * the shopping runs she's on (her own, her team's, or her task's), each
 * with its cash, list, receipt and "Tapos na"; "Kailangan" is what's needed
 * and not on a run yet. A pantry lead also makes draft runs from Kailangan
 * and sends them for a manager's approval. Before that SQL is applied it's
 * the one checklist and budget it always was.
 * She can add to and fix both lists, and search and filter them (client
 * feedback, 2026-10-02) -- if the manager has put her in charge of the
 * pantry. Otherwise she buys from the list and says what ran out
 * (../LINARA/supabase/add-pantry-roles.sql; the database holds the line).
 */
export default function PantryScreen() {
  const t = useT();
  const planQuery = useHouseholdPlan();
  // Her household's plan leaves Pantry out: the tab stays tappable and lands
  // here. Open while the plan is not known (lib/plan.ts featureOpen).
  const onPlan = featureOpen("pantry", planQuery.data);
  return (
    <View style={styles.screen}>
      <MemberHeader
        title={t("tabs.pantry")}
        tip={{
          title: t("tabs.pantry"),
          body: t("shell.tipPantry"),
          label: t("shell.tipLabel", { title: t("tabs.pantry") }),
        }}
      />
      {onPlan ? <PantryContent /> : <PantryLocked />}
    </View>
  );
}

function PantryContent() {
  const queryClient = useQueryClient();
  const t = useT();
  const [receiptUri, setReceiptUri] = useState<string | null>(null);
  const [receiptPendingUpload, setReceiptPendingUpload] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [palengkeSearch, setPalengkeSearch] = useState("");
  const [palengkeFilter, setPalengkeFilter] = useState<PalengkeFilter>("all");
  const [pantrySearch, setPantrySearch] = useState("");
  const [pantryFilter, setPantryFilter] = useState<PantryFilter>("all");
  const [addingGrocery, setAddingGrocery] = useState(false);
  const [addingPantry, setAddingPantry] = useState(false);
  const [creatingRun, setCreatingRun] = useState(false);
  // Pantry ids she took off Kailangan while they were only suggested.
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  // Runs she saved a receipt for while the tab was open.
  const [snappedRuns, setSnappedRuns] = useState<Set<string>>(new Set());

  const profileQuery = useQuery({
    queryKey: ["my-helper-profile"],
    queryFn: getMyHelperProfile,
  });
  const helperId = profileQuery.data?.id ?? null;
  // One house's pantry: hers, or the one she picked if she works in several.
  const places = useWorkplaces(profileQuery.data?.householdId ?? null);
  const house = places.oneHouse;
  const { budget } = usePalengkeBudget(house);
  const edits = usePantryEdits(house);
  const runs = useGroceryRuns(house);
  const runsOn = runs.available === true;
  const openRunIds = runsOn ? runs.open.map((r) => r.id) : null;

  // The manager can change this from the web at any time, and nothing pushes
  // it here, so check again whenever she opens the tab. The same goes for the
  // palengke: a run approved, or a line added, on the web since she last
  // looked (tabs stay mounted, so nothing else would re-read them).
  const roleQuery = useQuery({
    queryKey: ["my-pantry-role"],
    queryFn: getMyPantryRole,
  });
  const { refetch: refetchRole } = roleQuery;
  useFocusEffect(
    useCallback(() => {
      void refetchRole();
      void queryClient.invalidateQueries({ queryKey: ["grocery-runs"] });
      void queryClient.invalidateQueries({ queryKey: ["grocery-items"] });
      void queryClient.invalidateQueries({ queryKey: ["pantry-items"] });
    }, [refetchRole, queryClient]),
  );
  // Until it's known, show the smaller set rather than flash controls away.
  const inCharge = roleQuery.data === "lead";
  // Back closes whichever inline form is rendered, before leaving the tab, and
  // not while that form's save is in flight (its result would land unseen).
  useBackToClose(inCharge && creatingRun, () => setCreatingRun(false), runs.busy === "new-run");
  useBackToClose(
    inCharge && addingGrocery,
    () => setAddingGrocery(false),
    edits.savingId === "new-grocery",
  );
  useBackToClose(
    inCharge && addingPantry,
    () => setAddingPantry(false),
    edits.savingId === "new-pantry",
  );

  const pantryQuery = useQuery({
    queryKey: ["pantry-items", house],
    queryFn: () => getPantryItems(house as string),
    enabled: Boolean(house),
  });

  const groceryQuery = useQuery({
    queryKey: ["grocery-items", house, openRunIds?.join(",") ?? "all"],
    queryFn: () => getGroceryItems(house as string, openRunIds, startOfToday(new Date())),
    // Which lines to ask for depends on whether there are runs.
    enabled: Boolean(house) && runs.available !== null,
  });

  const latestReceiptQuery = useQuery({
    queryKey: ["grocery-receipt-latest", house],
    queryFn: () => getLatestGroceryReceipt(house as string),
    enabled: Boolean(house),
  });
  const [snapError, setSnapError] = useState<string | null>(null);

  /** A receipt after buying, for a run or none, task or no task. Online only. */
  const snapMutation = useMutation({
    mutationFn: async (runId?: string) => {
      const householdId = house;
      if (!householdId) throw new Error(t("pantry.hindiPaNaLoadAng"));
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        throw new Error(t("pantry.kailanganNgCameraAccessPara"));
      }
      const shot = await ImagePicker.launchCameraAsync({ quality: 0.9 });
      if (shot.canceled || !shot.assets?.[0]) return false;
      if (await isOffline()) {
        throw new Error(t("pantry.walangInternetKunanUlitAng"));
      }
      const uploaded = await uploadEvidenceImage(
        shot.assets[0].uri,
        `${householdId}/receipts/${Date.now()}.jpg`,
      );
      await recordGroceryReceipt(householdId, uploaded.path, undefined, runId);
      return true;
    },
    onMutate: () => setSnapError(null),
    onSuccess: (saved, runId) => {
      if (saved && runId) setSnappedRuns((prev) => new Set(prev).add(runId));
      return queryClient.invalidateQueries({ queryKey: ["grocery-receipt-latest"] });
    },
    onError: (err) =>
      setSnapError(err instanceof Error ? err.message : t("pantry.hindiNaSaveAngResibo")),
  });

  const palengkeTicketQuery = useQuery({
    queryKey: ["palengke-ticket", helperId],
    queryFn: () => getActivePalengkeTicket(helperId as string),
    enabled: Boolean(helperId),
  });

  const toggleMutation = useMutation({
    mutationFn: async (item: GroceryItemRow) => {
      if (!isSuggested(item)) return setGroceryItemBought(item.id, !item.bought);
      // A low pantry item ticked straight from Kailangan: it goes on the list
      // and is bought, so the pantry restocks as for any other line.
      const id = await addGroceryItem(house as string, {
        name: item.name,
        qty: item.qty,
        unit: item.unit,
        pantryItemId: item.pantryItemId,
      });
      await setGroceryItemBought(id, true);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["grocery-items"] });
      void queryClient.invalidateQueries({ queryKey: ["pantry-items"] });
    },
  });
  const addSuggestionMutation = useMutation({
    mutationFn: (v: { item: GroceryItemRow; name: string; qty: number; unit: string }) =>
      addGroceryItem(house as string, {
        name: v.name,
        qty: v.qty,
        unit: v.unit,
        pantryItemId: v.item.pantryItemId,
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["grocery-items"] }),
  });

  const costMutation = useMutation({
    mutationFn: ({ item, cost }: { item: GroceryItemRow; cost: number | null }) =>
      setGroceryItemCost(item.id, cost),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["grocery-items"] }),
  });

  const completeRunMutation = useMutation({
    mutationFn: async ({
      ticketId,
      photoUrl,
      localUri,
    }: {
      ticketId: string;
      photoUrl: string | null;
      localUri: string | null;
    }) => {
      if (localUri) {
        await enqueueSyncAction(
          "complete_ticket",
          { ticketId, householdId: profileQuery.data?.householdId ?? "" },
          localUri,
        );
        return { queued: true };
      }
      await completeTicket(ticketId, photoUrl ?? undefined);
      return { queued: false };
    },
    onSuccess: (result) => {
      setReceiptUri(null);
      setReceiptPendingUpload(false);
      if (result.queued) {
        queryClient.setQueryData(["palengke-ticket", helperId], null);
      } else {
        queryClient.invalidateQueries({ queryKey: ["palengke-ticket", helperId] });
        queryClient.invalidateQueries({ queryKey: ["focus-task", helperId] });
      }
    },
  });

  const groceryItems = useMemo(() => groceryQuery.data ?? [], [groceryQuery.data]);
  const pantryItems = useMemo(() => pantryQuery.data ?? [], [pantryQuery.data]);
  // With runs, the checklist below is Kailangan: what isn't on a run. Low
  // pantry items join it as the manager's Needed list shows them (QA LM-15).
  const realPool = runsOn ? groceryItems.filter((g) => !g.runId) : groceryItems;
  const poolItems = [...realPool, ...pantrySuggestions(pantryItems, groceryItems, dismissed)];
  // A suggestion edited is put on the list as typed; removed, it's hidden here.
  const editLine: typeof edits.editGrocery = (item, values, done) => {
    if (!isSuggested(item)) return edits.editGrocery(item, values, done);
    addSuggestionMutation.mutate({ item, ...values }, { onSuccess: done });
  };
  const removeLine = (item: GroceryItemRow) => {
    if (!isSuggested(item)) return edits.removeGrocery(item);
    if (item.pantryItemId) setDismissed((prev) => new Set(prev).add(item.pantryItemId as string));
  };
  const readyRuns = runs.open.filter((r) => r.status === "ready");
  const leadRuns = inCharge ? runs.open.filter((r) => r.status !== "ready") : [];
  const itemsOf = (runId: string) => groceryItems.filter((g) => g.runId === runId);
  const shownGroceries = poolItems.filter(
    (item) =>
      matchesQuery(item.name, palengkeSearch) &&
      (palengkeFilter === "all" || (palengkeFilter === "bought") === item.bought),
  );
  const shownPantry = pantryItems.filter(
    (item) =>
      matchesQuery(item.name, pantrySearch) &&
      (pantryFilter === "all" ||
        (pantryFilter === "low" ? needsBuying(item) : item.category === pantryFilter)),
  );
  const listedPantryIds = useMemo(
    () =>
      new Set(
        groceryItems
          .filter((g) => !g.bought && g.pantryItemId)
          .map((g) => g.pantryItemId as string),
      ),
    [groceryItems],
  );
  const filtering = (search: string, filter: string) => Boolean(search.trim()) || filter !== "all";
  // By shelf, once there's more than one; one heading over the lot is noise.
  const groceryGroups = groupByPantryCategory(shownGroceries, pantryItems, PANTRY_CATEGORIES);
  const spent = groceryItems
    .filter((item) => item.bought)
    .reduce((sum, item) => sum + (item.actualCost ?? 0), 0);

  const captureReceipt = async () => {
    setCaptureError(null);
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setCaptureError(t("pantry.kailanganNgCameraAccessPara2"));
      return;
    }

    const result = await ImagePicker.launchCameraAsync({ quality: 0.9 });
    if (result.canceled || !result.assets?.[0]) {
      return;
    }

    const localUri = result.assets[0].uri;

    if (await isOffline()) {
      setReceiptUri(localUri);
      setReceiptPendingUpload(true);
      return;
    }

    setUploading(true);
    try {
      const householdId = house ?? "unknown";
      const storagePath = `${householdId}/receipts/${Date.now()}.jpg`;
      const uploaded = await uploadEvidenceImage(localUri, storagePath);
      setReceiptUri(uploaded.signedUrl);
      setReceiptPendingUpload(false);
      // Also on the receipts list, so the manager still sees it after the run
      // is done. Best effort: the run completes with its photo either way.
      if (palengkeTicketQuery.data) {
        recordGroceryReceipt(householdId, uploaded.path, palengkeTicketQuery.data.id)
          .then(() => queryClient.invalidateQueries({ queryKey: ["grocery-receipt-latest"] }))
          .catch(() => {});
      }
    } catch (err) {
      setCaptureError(err instanceof Error ? err.message : t("pantry.hindiNaUploadAngLarawan"));
    } finally {
      setUploading(false);
    }
  };

  const palengkeTicket = palengkeTicketQuery.data;
  // Offline with nothing loaded: say so, not "nothing to buy" (QA F-LM-002).
  const noProfile = noDataToShow(profileQuery);
  const noPalengke = noProfile || noDataToShow(groceryQuery);
  const noPantry = noProfile || noDataToShow(pantryQuery);

  return (
    <KeyboardScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <HouseSwitcher places={places} />

      {groceryQuery.isLoading ? (
        <PantrySkeleton testID="pantry-loading" />
      ) : noPalengke ? (
        <Text style={styles.errorText}>{t("pantry.walangInternetKayaHindiMa")}</Text>
      ) : (
        <>
          {!runsOn && budget !== null && <BudgetBar spent={spent} budget={budget} />}

          {runsOn && (readyRuns.length > 0 || leadRuns.length > 0) && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>{t("pantry.mgaRun").toUpperCase()}</Text>
              {readyRuns.map((run) => (
                <RunCard
                  key={run.id}
                  run={run}
                  items={itemsOf(run.id)}
                  onToggle={(item) => toggleMutation.mutate(item)}
                  onCost={(item, cost) => costMutation.mutate({ item, cost })}
                  onSnap={() => snapMutation.mutate(run.id)}
                  snapping={snapMutation.isPending && snapMutation.variables === run.id}
                  snapped={snappedRuns.has(run.id)}
                  closing={runs.busy === run.id}
                  onClose={(change) => runs.close(run, change)}
                />
              ))}
              {leadRuns.map((run) => (
                <LeadRunCard
                  key={run.id}
                  run={run}
                  items={itemsOf(run.id)}
                  busy={runs.busy !== null}
                  onSubmit={() => void runs.submit(run)}
                  onWithdraw={() => void runs.withdraw(run)}
                  onDelete={() => void runs.remove(run)}
                  onBackToPool={(item) => void runs.backToPool(item.id)}
                />
              ))}
              {snapError && snapMutation.variables ? (
                <Text style={styles.errorText}>{snapError}</Text>
              ) : null}
            </View>
          )}
          {runs.error ? <Text style={styles.errorText}>{runs.error}</Text> : null}

          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <View style={styles.titleRow}>
                <Text style={styles.sectionTitle}>
                  {runsOn ? t("pantry.kailangan") : t("pantry.listahanSaPalengke")}
                </Text>
                <HelpTip
                  kind="question"
                  testID="pantry-market-tip"
                  label={t("pantry.tipLabel", {
                    title: runsOn ? t("pantry.kailangan") : t("pantry.listahanSaPalengke"),
                  })}
                  title={runsOn ? t("pantry.kailangan") : t("pantry.listahanSaPalengke")}
                  body={t("pantry.tipMarket")}
                />
              </View>
              <View style={styles.headButtons}>
                {inCharge && runsOn && !creatingRun && realPool.some((g) => !g.bought) && (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={4}
                    testID="pantry-make-run"
                    onPress={() => setCreatingRun(true)}
                    style={styles.addButton}
                    accessibilityLabel={t("pantry.gumawaNgRunMulaSa")}
                  >
                    <Ionicons name="cart-outline" size={16} color={colors.pineTeal} />
                    <Text style={styles.addButtonText}>{t("pantry.gumawaNgRun")}</Text>
                  </Pressable>
                )}
                {inCharge && !addingGrocery && (
                  <Pressable
                    accessibilityRole="button"
                    hitSlop={4}
                    testID="pantry-add-grocery"
                    onPress={() => setAddingGrocery(true)}
                    style={styles.addButton}
                    accessibilityLabel={t("pantry.magdagdagSaPalengkeList")}
                  >
                    <Ionicons name="add" size={16} color={colors.pineTeal} />
                    <Text style={styles.addButtonText}>{t("pantry.magdagdag")}</Text>
                  </Pressable>
                )}
              </View>
            </View>
            {inCharge && creatingRun && (
              <Card>
                <NewRunForm
                  pool={realPool}
                  saving={runs.busy === "new-run"}
                  onSubmit={(title, itemIds) =>
                    void runs
                      .createDraft(title, itemIds, null)
                      .then((ok) => ok && setCreatingRun(false))
                  }
                  onCancel={() => setCreatingRun(false)}
                />
              </Card>
            )}
            {inCharge && addingGrocery && (
              <Card>
                <ItemForm
                  kind="grocery"
                  submitLabel="Idagdag"
                  saving={edits.savingId === "new-grocery"}
                  onSubmit={async (values) => {
                    if (await edits.addGrocery(values)) setAddingGrocery(false);
                  }}
                  onCancel={() => setAddingGrocery(false)}
                />
              </Card>
            )}
            {poolItems.length > 0 && (
              <ListFilter
                query={palengkeSearch}
                onQuery={setPalengkeSearch}
                chips={PALENGKE_CHIPS}
                active={palengkeFilter}
                onChip={setPalengkeFilter}
              />
            )}
            {groceryGroups.length === 0 ? (
              <Card testID="pantry-market-empty-card">
                <PalengkeChecklist
                  items={[]}
                  empty={
                    filtering(palengkeSearch, palengkeFilter)
                      ? {
                          heading: t("pantry.emptyMatchHeading"),
                          accent: t("pantry.emptyMatchAccent"),
                          lines: [t("pantry.emptyMatchLine")],
                          testID: "pantry-no-matches",
                        }
                      : {
                          heading: t("pantry.emptyMarketHeading"),
                          accent: t("pantry.emptyMarketAccent"),
                          lines: [
                            pantryItems.length === 0
                              ? t("pantry.kapagMayLamanNaAng")
                              : runsOn
                                ? t("pantry.walangKailangangBilhinNgayon")
                                : t("pantry.walangLamanAngPalengkeList"),
                          ],
                        }
                  }
                  canEdit={inCharge}
                  savingId={edits.savingId}
                  onToggle={(item) => toggleMutation.mutate(item)}
                  onCost={(item, cost) => costMutation.mutate({ item, cost })}
                  onEdit={editLine}
                  onRemove={removeLine}
                />
              </Card>
            ) : (
              groceryGroups.map(({ section, items }) => (
                <Card key={section.key} testID={`pantry-market-group-${section.key}`}>
                  {groceryGroups.length > 1 && (
                    <Text style={styles.groupLabel}>{section.label.toUpperCase()}</Text>
                  )}
                  <PalengkeChecklist
                    items={items}
                    canEdit={inCharge}
                    savingId={edits.savingId}
                    onToggle={(item) => toggleMutation.mutate(item)}
                    onCost={(item, cost) => costMutation.mutate({ item, cost })}
                    onEdit={editLine}
                    onRemove={removeLine}
                  />
                </Card>
              ))
            )}
          </View>
        </>
      )}

      {!palengkeTicket && !groceryQuery.isLoading && !noPalengke && (
        <ReceiptSnapCard
          latest={latestReceiptQuery.data ?? null}
          saving={snapMutation.isPending && !snapMutation.variables}
          error={snapMutation.variables ? null : snapError}
          runOpen={runsOn && readyRuns.length > 0}
          onSnap={() => snapMutation.mutate(undefined)}
        />
      )}

      {runsOn && runs.recent.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>{t("pantry.mgaNataposNaRun").toUpperCase()}</Text>
          <PastRuns runs={runs.recent} spent={runs.recentSpent} />
        </View>
      )}

      {palengkeTicket ? (
        <View style={styles.section}>
          {captureError ? <Text style={styles.errorText}>{captureError}</Text> : null}
          <ReceiptCaptureCard
            ticket={palengkeTicket}
            receiptUri={receiptUri}
            uploading={uploading}
            completing={completeRunMutation.isPending}
            onCapture={captureReceipt}
            onComplete={() => {
              if (receiptUri) {
                completeRunMutation.mutate({
                  ticketId: palengkeTicket.id,
                  photoUrl: receiptPendingUpload ? null : receiptUri,
                  localUri: receiptPendingUpload ? receiptUri : null,
                });
              }
            }}
          />
        </View>
      ) : null}

      {edits.error ? <Text style={styles.errorText}>{edits.error}</Text> : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <View style={styles.titleRow}>
            <Text style={styles.sectionTitle}>{t("pantry.lamanNgPantry")}</Text>
            <HelpTip
              kind="question"
              testID="pantry-stock-tip"
              label={t("pantry.tipLabel", { title: t("pantry.lamanNgPantry") })}
              title={t("pantry.lamanNgPantry")}
              body={t("pantry.pindutinAngUbosNaKapag")}
            />
          </View>
          {inCharge && !addingPantry && (
            <Pressable
              accessibilityRole="button"
              hitSlop={4}
              testID="pantry-add-pantry"
              onPress={() => setAddingPantry(true)}
              style={styles.addButton}
              accessibilityLabel={t("pantry.magdagdagSaPantry")}
            >
              <Ionicons name="add" size={16} color={colors.pineTeal} />
              <Text style={styles.addButtonText}>{t("pantry.magdagdag")}</Text>
            </Pressable>
          )}
        </View>
        {inCharge && addingPantry && (
          <Card>
            <ItemForm
              kind="pantry"
              submitLabel="Idagdag"
              saving={edits.savingId === "new-pantry"}
              onSubmit={async (values) => {
                if (await edits.addPantry(values)) setAddingPantry(false);
              }}
              onCancel={() => setAddingPantry(false)}
            />
          </Card>
        )}
        {pantryItems.length > 0 && (
          <ListFilter
            query={pantrySearch}
            onQuery={setPantrySearch}
            chips={PANTRY_CHIPS}
            active={pantryFilter}
            onChip={setPantryFilter}
          />
        )}
        {noPantry ? (
          <Text style={styles.errorText}>{t("pantry.walangInternetKayaHindiMa2")}</Text>
        ) : pantryQuery.isLoading ? (
          <PantrySkeleton testID="pantry-stock-loading" />
        ) : pantryQuery.isError ? (
          <Text style={styles.errorText}>{t("pantry.hindiMaLoadAngPantry")}</Text>
        ) : pantryItems.length === 0 && !inCharge ? (
          <PantryStockList
            items={[]}
            canManage={false}
            empty={{
              heading: t("pantry.emptyPantryHeading"),
              accent: t("pantry.emptyPantryAccent"),
              lines: [t("pantry.walaPangLamanAngPantry")],
            }}
            listedIds={listedPantryIds}
            savingId={edits.savingId}
            onStep={edits.stepPantry}
            onEdit={edits.editPantry}
            onList={edits.listPantryItem}
            onMarkOut={edits.markOut}
          />
        ) : (
          <PantryStockList
            items={shownPantry}
            canManage={inCharge}
            empty={
              filtering(pantrySearch, pantryFilter)
                ? {
                    heading: t("pantry.emptyMatchHeading"),
                    accent: t("pantry.emptyMatchAccent"),
                    lines: [t("pantry.emptyMatchLine")],
                    testID: "pantry-no-matches",
                  }
                : {
                    heading: t("pantry.emptyPantryHeading"),
                    accent: t("pantry.emptyPantryAccent"),
                    // No starter list any more (user, 2026-10-07): empty until items are added.
                    lines: [
                      pantryItems.length === 0
                        ? t("pantry.walaPangLamanAngPantry2")
                        : t("pantry.walangLamanSaPantryList"),
                    ],
                  }
            }
            listedIds={listedPantryIds}
            savingId={edits.savingId}
            onStep={edits.stepPantry}
            onEdit={edits.editPantry}
            onList={edits.listPantryItem}
            onMarkOut={edits.markOut}
          />
        )}
      </View>
    </KeyboardScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.sand,
  },
  content: {
    padding: space.screenSide,
    gap: space.cardGap,
  },
  section: {
    gap: space.cardGap,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  titleRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    gap: 6,
  },
  addButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.headerGreen,
    paddingHorizontal: 12,
  },
  addButtonText: {
    ...type.chip,
    fontSize: 12,
    color: colors.headerGreen,
  },
  // Card title (14 Bold) for the two main lists.
  sectionTitle: {
    ...type.cardTitle,
    color: colors.ink,
  },
  // Card label (12 Bold capitals, muted) for the smaller sections.
  sectionLabel: {
    ...type.cardLabel,
    color: colors.mutedInk,
  },
  groupLabel: {
    ...type.cardLabel,
    color: colors.mutedInk,
    paddingBottom: 4,
  },
  errorText: {
    ...type.small,
    color: colors.terracottaInk,
  },
});
