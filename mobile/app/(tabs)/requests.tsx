// My requests, newest first, each with how it stands now.
//
// A signed-in customer sees the requests saved to their account (on any
// device): the phone's own requests are saved to it whenever the list
// loads, and the account's list is the one shown. Requests on this phone
// that aren't in the account (saved to someone else's, or gone) follow,
// checked one by one as before. Everyone else sees the requests made on
// this phone, and a signed-out person is offered a free account to see
// them on any device. A request from the website can be added by its link.
import { useCallback, useEffect, useRef, useState } from "react";
import { View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect, useLocalSearchParams, useNavigation } from "expo-router";
import { ClipboardList, ClipboardPaste, Link2, Plus } from "lucide-react-native";
import { appointmentText } from "@shared/appointments";
import { getService } from "@shared/data";
import { estimateText, formatDate } from "@shared/jobs";
import type { CustomerJob, Estimate, JobStatus, RequestListItem } from "@shared/types";
import { firstName } from "@/components/customer/parts";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Heading,
  JobStatusBadge,
  LoadingView,
  Notice,
  Screen,
  ServiceDisc,
  Text,
  TextField,
  jobStatusBadge,
} from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { isCustomer, useAuth } from "@/lib/auth";
import { useCatalog } from "@/lib/catalog";
import { addMyRequest, jobsSeenSince, syncAccountRequests, useAccountRequests, useMyRequests, type MyRequest } from "@/lib/my-requests";
import { customerHref, jobHref, param, requestHref } from "@/lib/routes";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
// Checking again when the tab shows waits this long; pull down to check now.
const RECHECK_MS = 60_000;
// Requests checked at the same time.
const AT_ONCE = 4;

// What the list knows about a request on this phone now.
type Live = { job?: CustomerJob; missing?: boolean; failed?: boolean };

// One row, from the account's list or from this phone's.
type Row = {
  id: string;
  title: string;
  service: string;
  createdAt: string;
  status?: JobStatus;
  business?: string | null; // the business it's with
  startsAt?: string | null; // the confirmed appointment
  estimate?: Estimate | null; // the business's estimate while accepted
  awaitingConfirm?: boolean; // marked completed, not confirmed yet
  missing?: boolean;
};

function fromAccount(r: RequestListItem): Row {
  return {
    id: r.id,
    title: r.title,
    service: r.service,
    createdAt: r.createdAt,
    status: r.status,
    business: r.business,
    startsAt: r.startsAt,
    estimate: r.estimate ?? null,
    awaitingConfirm: r.status === "done" && !r.completionConfirmedAt,
  };
}

function fromPhone(r: MyRequest, live?: Live): Row {
  const job = live?.job;
  if (!job) return { id: r.id, title: r.title, service: r.service, createdAt: r.createdAt, missing: live?.missing };
  return {
    id: r.id,
    title: job.title,
    service: job.service,
    createdAt: job.createdAt,
    status: job.status,
    business: job.business?.name ?? null,
    startsAt: job.status === "booked" ? (job.appointment?.startsAt ?? null) : null,
    estimate: job.status === "booked" ? job.estimate : null,
    awaitingConfirm: job.status === "done" && !job.completionConfirmedAt,
  };
}

export default function MyRequestsScreen() {
  const { requests, loading } = useMyRequests();
  const { account } = useAuth();
  const customer = isCustomer(account) ? account : null;
  const signedIn = Boolean(account);
  const accountRequests = useAccountRequests();
  const params = useLocalSearchParams();
  const navigation = useNavigation();
  const [welcome, setWelcome] = useState(false);
  const [live, setLive] = useState<Record<string, Live>>({});
  const [syncError, setSyncError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // In the account's list (a signed-in customer's): those are shown from it.
  const inAccount = new Set(customer ? (accountRequests ?? []).map((r) => r.id) : []);
  const phoneOnly = [...requests].filter((r) => !inAccount.has(r.id)).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ids = phoneOnly.map((r) => r.id).join(",");
  // When the list was last checked, and which requests it had then.
  const checked = useRef({ at: 0, ids: "", account: "" });

  // "/requests?welcome=1" after signing up: say hello once.
  const welcomeKey = param(params.welcome);
  useEffect(() => {
    if (welcomeKey !== "1") return;
    setWelcome(true);
    // Through the screen's own navigation: router.setParams throws when the
    // link opened the app straight onto this screen.
    navigation.setParams({ welcome: undefined } as never);
  }, [welcomeKey, navigation]);

  // The account's list (saving this phone's requests to it first), then
  // every phone-only request, without its photos (the list doesn't show
  // them) and a few at a time, to go easy on mobile data.
  const check = useCallback(async () => {
    checked.current = { at: Date.now(), ids, account: customer?.id ?? "" };
    let skip = new Set<string>();
    if (customer) {
      try {
        const synced = await syncAccountRequests();
        skip = new Set(synced.requests.map((r) => r.id));
        setSyncError(null);
      } catch (e) {
        setSyncError(errorMessage(e));
      }
    }
    const list = (ids ? ids.split(",") : []).filter((id) => !skip.has(id));
    const results: [string, Live][] = [];
    for (let i = 0; i < list.length; i += AT_ONCE) {
      const batch = await Promise.all(
        list.slice(i, i + AT_ONCE).map(async (id): Promise<[string, Live]> => {
          try {
            return [id, { job: await api.getRequest(id, { photos: false }) }];
          } catch (e) {
            return [id, e instanceof ApiError && e.status === 404 ? { missing: true } : { failed: true }];
          }
        }),
      );
      results.push(...batch);
    }
    // A failed check keeps what was known before.
    setLive((before) => ({
      ...before,
      ...Object.fromEntries(results.map(([id, now]) => [id, now.failed && before[id]?.job ? before[id] : now])),
    }));
  }, [ids, customer]);

  // Check when the tab shows: straight away when the list or the account
  // has changed, otherwise at most once a minute. In between, show what the
  // request page found, such as a booking just made there.
  useFocusEffect(
    useCallback(() => {
      const same = checked.current.ids === ids && checked.current.account === (customer?.id ?? "");
      if (same && Date.now() - checked.current.at < RECHECK_MS) {
        const fresh = jobsSeenSince(checked.current.at);
        if (fresh.length) setLive((before) => ({ ...before, ...Object.fromEntries(fresh.map((job) => [job.id, { job }])) }));
        return;
      }
      void check();
    }, [check, ids, customer]),
  );

  async function pull() {
    setRefreshing(true);
    await check();
    setRefreshing(false);
  }

  // A customer's first load waits for the account (unless it failed).
  if (loading || (customer && accountRequests === null && !syncError)) {
    return (
      <Screen scroll={false}>
        <LoadingView />
      </Screen>
    );
  }

  const accountRows = customer ? (accountRequests ?? []).map(fromAccount) : [];
  const phoneRows = phoneOnly.map((r) => fromPhone(r, live[r.id]));
  const empty = accountRows.length === 0 && phoneRows.length === 0;
  const ask = () => router.push(requestHref());

  return (
    <Screen refreshing={refreshing} onRefresh={pull} gap={24} testID="my-requests">
      {welcome ? (
        <Notice tone="leaf" title={`Welcome to LekkerFix${customer ? `, ${firstName(customer.name)}` : ""}!`} testID="requests-welcome">
          Your account is ready, and the requests from this phone are in it.
        </Notice>
      ) : null}
      {customer ? (
        syncError ? (
          <Notice
            tone="warning"
            title="We couldn't load your account's requests"
            action={
              <Button size="sm" variant="secondary" onPress={() => void pull()} testID="requests-retry">
                Try again
              </Button>
            }
          >
            {`${syncError} Showing the requests on this phone.`}
          </Notice>
        ) : (
          <Notice tone="leaf" testID="requests-in-account">
            Saved in your account: see them on any device.
          </Notice>
        )
      ) : null}

      {empty ? (
        <EmptyState
          icon={ClipboardList}
          title="No requests yet"
          message="Requests you send appear here, so you can follow them and message the business."
          action={
            <Button size="lg" onPress={ask} testID="requests-start">
              Ask for help
            </Button>
          }
          testID="requests-empty"
        />
      ) : (
        <>
          <Button size="lg" fullWidth onPress={ask} testID="requests-ask">
            Ask for help
          </Button>
          {accountRows.length > 0 ? (
            <View style={{ gap: 12 }} testID="requests-account">
              {accountRows.map((r) => (
                <RequestRow key={r.id} row={r} />
              ))}
            </View>
          ) : null}
          {phoneRows.length > 0 ? (
            <View style={{ gap: 12 }} testID="requests-phone">
              {customer && accountRows.length > 0 ? (
                <View style={{ gap: 4 }}>
                  <Heading size="lg">On this phone only</Heading>
                  <Text color="inkSoft">These aren&apos;t in your account. They may be saved to another account.</Text>
                </View>
              ) : null}
              {phoneRows.map((r) => (
                <RequestRow key={r.id} row={r} />
              ))}
            </View>
          ) : null}
        </>
      )}

      {!signedIn ? (
        <Card tone="peach" style={{ gap: 12, padding: 20 }} testID="requests-account-offer">
          <Text size="xl" weight="bold" accessibilityRole="header">
            See your requests on any device
          </Text>
          <Text>Requests you send are saved on this phone. With a free account they&apos;re saved to your account too.</Text>
          <Button variant="secondary" fullWidth onPress={() => router.push(customerHref.signup())} testID="requests-signup">
            Sign up as a Customer
          </Button>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", columnGap: 4 }}>
            <Text color="inkSoft">Already have an account?</Text>
            <Button variant="ghost" size="sm" onPress={() => router.push(customerHref.login)} testID="requests-login">
              Log in
            </Button>
          </View>
        </Card>
      ) : null}

      <AddFromLink customer={Boolean(customer)} />
    </Screen>
  );
}

function RequestRow({ row }: { row: Row }) {
  const catalog = useCatalog();
  const service = getService(catalog, row.service);
  const needsBusiness = row.status === "open" && row.business === null;
  const hasAppointment = Boolean(row.startsAt);
  const status = row.status ? jobStatusBadge(row.status, needsBusiness, hasAppointment).label : row.missing ? "Not found" : "";
  const meta = `Sent ${formatDate(row.createdAt)} · ${service?.name ?? "Home service"}`;
  return (
    <Card onPress={() => router.push(jobHref(row.id))} accessibilityLabel={[row.title, status, meta].filter(Boolean).join(". ")} testID={`request-${row.id}`}>
      <View style={{ flexDirection: "row", gap: 12 }}>
        {service ? <ServiceDisc icon={service.icon} /> : null}
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <Text size="lg" weight="bold">
            {row.title}
          </Text>
          {row.status ? (
            <JobStatusBadge status={row.status} hasAppointment={hasAppointment} needsBusiness={needsBusiness} />
          ) : row.missing ? (
            <Badge tone="danger">Not found</Badge>
          ) : null}
          {row.missing ? <Text color="inkSoft">We can&apos;t find this request any more.</Text> : null}
          {row.business ? <Text>{row.status === "open" ? `Sent to ${row.business}` : `With ${row.business}`}</Text> : null}
          {row.status === "booked" && row.startsAt ? <Text weight="bold">{appointmentText(row.startsAt)}</Text> : null}
          {row.status === "booked" && !row.startsAt && row.estimate ? <Text>{`Estimated: ${estimateText(row.estimate)}`}</Text> : null}
          {row.awaitingConfirm ? (
            <Text weight="bold" color="brand700">
              Marked completed. Please confirm or report a problem.
            </Text>
          ) : null}
          <Text color="inkSoft">{meta}</Text>
        </View>
      </View>
    </Card>
  );
}

// Adds a request made on the website (or another phone) by its link, and
// saves it to a signed-in customer's account too.
function AddFromLink({ customer }: { customer: boolean }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function paste() {
    try {
      const pasted = await Clipboard.getStringAsync();
      if (pasted) {
        setText(pasted.trim());
        setError(null);
      }
    } catch {
      // Nothing to paste.
    }
  }

  async function add() {
    if (!text.trim()) {
      setError("Paste or type your request's link first.");
      return;
    }
    const id = UUID.exec(text)?.[0]?.toLowerCase();
    if (!id) {
      setError("That doesn't look like a request's link. Copy the whole link from the website: it ends in /jobs/ and a long code.");
      return;
    }
    setError(null);
    setAdding(true);
    try {
      const job = await api.getRequest(id);
      await addMyRequest({ id: job.id, title: job.title, service: job.service, createdAt: job.createdAt });
      // Saved to the account too; if that fails, My requests tries again.
      if (customer) await syncAccountRequests().catch(() => {});
      setText("");
      setOpen(false);
      router.push(jobHref(job.id));
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? "We can't find that request. Check that the link is complete." : errorMessage(e));
    } finally {
      setAdding(false);
    }
  }

  if (!open) {
    return (
      <Button variant="ghost" icon={Link2} onPress={() => setOpen(true)} style={{ alignSelf: "center" }} testID="requests-add-link">
        Add a request from a link
      </Button>
    );
  }

  return (
    <Card style={{ gap: 12 }}>
      <TextField
        label="Your request's link"
        hint="Sent a request on the website? Paste its link to see it here."
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError(null);
        }}
        placeholder="For example: lekkerfix.com/jobs/…"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={() => void add()}
        error={error}
        autoFocus
        testID="requests-link"
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button variant="secondary" icon={ClipboardPaste} onPress={() => void paste()} testID="requests-paste">
          Paste
        </Button>
        <Button icon={Plus} onPress={() => void add()} loading={adding} loadingText="Adding…" testID="requests-add">
          Add request
        </Button>
      </View>
    </Card>
  );
}
