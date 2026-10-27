// A customer's request with its quotes (the website's /jobs/[id]). Param:
// id; new=1 right after sending it. Knowing the id is what allows seeing
// and changing it, as on the website. It checks for news while it's on
// screen: every 20 seconds at first, then every minute, without the photos
// (they never change), to go easy on mobile data.
//
// The page leads with how the request stands, then what was asked for,
// then how to keep it: a signed-in customer's request is saved to their
// account (keeping it on this phone saves it there too); a guest keeps it
// on this phone or by its link, and is offered a free account.
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { router, Stack, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SearchX } from "lucide-react-native";
import { appointmentText } from "@shared/appointments";
import { getService } from "@shared/data";
import { quotePrice } from "@shared/prices";
import type { CustomerJob } from "@shared/types";
import { Booked, Cancelled, JobHeader, KeepRequest, Offers, Summary, type JobQuote, type KeepState } from "@/components/customer/job-view";
import { firstName } from "@/components/customer/parts";
import { Button, EmptyState, ErrorView, LoadingView, Notice, Screen, confirm } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import {
  addMyRequest,
  rememberJob,
  removeMyRequest,
  syncAccountRequests,
  updateMyRequest,
  useAccountRequests,
  useMyRequests,
} from "@/lib/my-requests";
import { param, requestHref } from "@/lib/routes";

// How often a request on screen checks for new quotes: every 20 seconds,
// every minute once nothing has changed for 5 minutes, and not at all after
// 15 quiet minutes (until it's opened again, the app comes back to the
// front, or it's pulled down).
const REFRESH_MS = 20_000;
const SLOW_REFRESH_MS = 60_000;
const SLOW_AFTER_MS = 5 * 60_000;
const STOP_AFTER_MS = 15 * 60_000;

// What can change about a request, to tell whether a check found news.
function signature(job: CustomerJob) {
  return JSON.stringify({ ...job, photos: job.photos.length });
}

export default function JobScreen() {
  const params = useLocalSearchParams();
  const id = param(params.id);
  const fresh = param(params.new) === "1";
  const catalog = useCatalog();
  const { requests } = useMyRequests();
  const onPhone = requests.some((r) => r.id === id);
  const { session, account } = useAuth();
  const customer = isCustomer(account);
  const accountRequests = useAccountRequests();

  const [job, setJob] = useState<CustomerJob | null>(null);
  // Why the first load failed.
  const [loadError, setLoadError] = useState<unknown>(null);
  // Why the latest check failed, while the last answer is still shown.
  const [stale, setStale] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [pending, setPending] = useState(false);
  const [accepting, setAccepting] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const shown = useRef<CustomerJob | null>(null);
  // Every load and change is numbered, so an answer to an older one (a
  // check still on its way when "Yes, book" was answered) can't undo a
  // newer one.
  const started = useRef(0);
  const applied = useRef(0);
  // When the request last changed (or the screen opened) and was last checked.
  const changedAt = useRef(Date.now());
  const checkedAt = useRef(0);

  // A signed-in customer's account list says whether this request is in
  // it; loading it also saves this phone's requests to the account.
  // A request on this phone that the list doesn't have yet (made after it
  // was loaded) is saved to the account once too.
  const syncedFor = useRef<string | null>(null);
  const missing = customer && accountRequests !== null && onPhone && !accountRequests.some((r) => r.id === id);
  useEffect(() => {
    if (!customer) return;
    if (accountRequests !== null && !(missing && syncedFor.current !== id)) return;
    if (accountRequests !== null) syncedFor.current = id;
    syncAccountRequests().catch(() => {});
  }, [customer, accountRequests, missing, id]);

  const show = useCallback((next: CustomerJob, seq: number) => {
    if (seq < applied.current) return;
    applied.current = seq;
    const before = shown.current?.id === next.id ? shown.current : null;
    // Checks leave the photos out: keep the ones already shown.
    const job = next.photos.length === 0 && before?.photos.length ? { ...next, photos: before.photos } : next;
    if (!before || signature(before) !== signature(job)) changedAt.current = Date.now();
    shown.current = job;
    setJob(job);
    setLoadError(null);
    setStale(null);
    // Keep the list on this phone up to date.
    void updateMyRequest(job.id, { title: job.title, service: job.service });
    rememberJob(job);
  }, []);

  const load = useCallback(async () => {
    const seq = ++started.current;
    checkedAt.current = Date.now();
    try {
      show(await api.getRequest(id, { photos: shown.current?.id !== id }), seq);
    } catch (e) {
      if (seq < applied.current) return;
      if (shown.current && !(e instanceof ApiError && e.status === 404)) {
        setStale(e instanceof ApiError && e.offline ? "You're offline. This shows the last update." : "We couldn't check for updates. Pull down to try again.");
        return;
      }
      shown.current = null;
      setJob(null);
      setLoadError(e);
    }
  }, [id, show]);

  // Load when the screen shows, then check while it's open and the app is
  // in front, as long as the request can still change.
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      changedAt.current = Date.now();
      void load();
      const timer = setInterval(() => {
        const status = shown.current?.status;
        if (AppState.currentState !== "active" || (status !== "open" && status !== "booked")) return;
        const quiet = Date.now() - changedAt.current;
        if (quiet > STOP_AFTER_MS) return;
        if (quiet > SLOW_AFTER_MS && Date.now() - checkedAt.current < SLOW_REFRESH_MS - 1000) return;
        void load();
      }, REFRESH_MS);
      return () => {
        setFocused(false);
        clearInterval(timer);
      };
    }, [load]),
  );

  // Back in front after a while: check now and start checking often again.
  useEffect(() => {
    if (!focused) return;
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" || Date.now() - checkedAt.current < REFRESH_MS) return;
      changedAt.current = Date.now();
      void load();
    });
    return () => sub.remove();
  }, [focused, load]);

  async function pull() {
    setRefreshing(true);
    changedAt.current = Date.now();
    await load();
    setRefreshing(false);
  }

  // A change the customer makes, answered with the request as it is now.
  async function act(change: () => Promise<CustomerJob>) {
    setActionError(null);
    setPending(true);
    const seq = ++started.current;
    try {
      show(await change(), seq);
    } catch (e) {
      setActionError(errorMessage(e));
      // It moved on (a quote withdrawn, already booked): show the latest.
      if (e instanceof ApiError && (e.status === 409 || e.status === 404)) void load();
    } finally {
      setPending(false);
      setAccepting(null);
    }
  }

  async function accept(quote: JobQuote) {
    const { business } = quote;
    const ok = await confirm({
      title: `Book ${business.name} for ${quotePrice(quote)}${quote.startsAt ? `, ${appointmentText(quote.startsAt, quote.hours)}` : ""}?`,
      message: "We'll share your name, number and address with them, and close the other quotes.",
      confirmText: `Yes, book ${firstName(business.contactName)}`,
      cancelText: "Not yet",
    });
    if (!ok) return;
    setAccepting(quote.id);
    await act(() => api.acceptQuote(id, quote.id));
  }

  async function cancel() {
    const ok = await confirm({
      title: "Cancel this request?",
      message: "Businesses can no longer see it or send quotes. This can't be undone.",
      confirmText: "Yes, cancel it",
      cancelText: "Keep it",
      destructive: true,
    });
    if (ok) await act(() => api.cancelRequest(id));
  }

  async function removeFromPhone() {
    const ok = await confirm({
      title: "Remove from My requests on this phone?",
      message: "The request isn't cancelled. You can add it back with its link.",
      confirmText: "Remove",
      destructive: true,
    });
    if (!ok) return;
    await removeMyRequest(id);
    if (router.canGoBack()) router.back();
  }

  function keep(saved: CustomerJob) {
    return addMyRequest({ id: saved.id, title: saved.title, service: saved.service, createdAt: saved.createdAt });
  }

  // Keeps it on this phone and saves it to the signed-in customer's account
  // (the phone's requests are saved to the account when it syncs).
  async function saveToAccount(saved: CustomerJob) {
    setSaveError(null);
    setSaving(true);
    try {
      await keep(saved);
      const { requests } = await syncAccountRequests();
      if (!requests.some((r) => r.id === saved.id)) setSaveError("This request is saved to another account.");
    } catch (e) {
      setSaveError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  }

  if (!job) {
    const missing = loadError instanceof ApiError && loadError.status === 404;
    return (
      <Screen scroll={!loadError || missing}>
        <Stack.Screen options={{ title: "Your request" }} />
        {!loadError ? (
          <LoadingView />
        ) : missing ? (
          <EmptyState
            icon={SearchX}
            title="We can't find that request"
            message="Check that the link is complete. It's the one shown when you sent your request."
            action={
              <View style={{ gap: 8, alignItems: "center" }}>
                <Button size="lg" onPress={() => router.replace(requestHref())} testID="job-missing-ask">
                  Ask for help
                </Button>
                {onPhone ? (
                  <Button variant="ghost" onPress={() => void removeMyRequest(id).then(() => router.back())} testID="job-missing-remove">
                    Remove it from My requests
                  </Button>
                ) : null}
              </View>
            }
          />
        ) : (
          <ErrorView error={loadError} onRetry={load} />
        )}
      </Screen>
    );
  }

  const service = getService(catalog, job.service);
  const acceptedQuote = job.quotes.find((q) => q.status === "accepted");
  const inAccount = accountRequests?.some((r) => r.id === job.id) ?? false;
  const keepState: KeepState = !session ? "guest" : customer && accountRequests ? (inAccount ? "yours" : "can-save") : null;

  return (
    <Screen refreshing={refreshing} onRefresh={pull} gap={28} testID="job">
      <Stack.Screen options={{ title: `Request #${job.number}` }} />
      {stale ? <Notice tone="warning">{stale}</Notice> : null}
      <JobHeader job={job} service={service} fresh={fresh} />
      {job.status === "open" ? (
        <Offers
          job={job}
          service={service}
          pending={pending}
          accepting={accepting}
          error={actionError}
          onAccept={(q) => void accept(q)}
          onAskEveryone={() => void act(() => api.askEveryone(id))}
        />
      ) : null}
      {job.status !== "open" && actionError ? <Notice tone="error">{actionError}</Notice> : null}
      {(job.status === "booked" || job.status === "done") && acceptedQuote ? (
        <Booked job={job} service={service} quote={acceptedQuote} onJob={(next) => show(next, ++started.current)} />
      ) : null}
      {job.status === "cancelled" ? <Cancelled job={job} /> : null}
      <Summary job={job} service={service} />
      <KeepRequest
        job={job}
        fresh={fresh}
        onPhone={onPhone}
        state={keepState}
        saving={saving}
        saveError={saveError}
        onKeep={() => void (customer ? saveToAccount(job) : keep(job))}
        onSaveToAccount={() => void saveToAccount(job)}
      />
      {job.status === "open" || (onPhone && !inAccount) ? (
        <View style={{ gap: 4, alignItems: "center" }}>
          {job.status === "open" ? (
            <Button variant="ghost" onPress={() => void cancel()} disabled={pending} style={{ alignSelf: "center" }} testID="job-cancel">
              Cancel request
            </Button>
          ) : null}
          {onPhone && !inAccount ? (
            <Button variant="ghost" onPress={() => void removeFromPhone()} style={{ alignSelf: "center" }} testID="job-remove">
              Remove from My requests on this phone
            </Button>
          ) : null}
        </View>
      ) : null}
    </Screen>
  );
}
