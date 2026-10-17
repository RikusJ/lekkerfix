// The requests made on this phone, newest first, each with how it stands
// now. Customers don't have accounts, so a request from the website can be
// added here with its link.
import { useCallback, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import * as Clipboard from "expo-clipboard";
import { router, useFocusEffect } from "expo-router";
import { ClipboardList, ClipboardPaste, Plus, X } from "lucide-react-native";
import { getService } from "@shared/data";
import { formatDate, jobStatusLabels } from "@shared/jobs";
import type { CustomerJob } from "@shared/types";
import { statusTones } from "@/components/customer/job-view";
import { Badge, Button, EmptyState, LoadingView, Screen, ServiceIcon, Text, TextField, confirm } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";
import { useCatalog } from "@/lib/catalog";
import { addMyRequest, jobsSeenSince, removeMyRequest, useMyRequests, type MyRequest } from "@/lib/my-requests";
import { jobHref, requestHref } from "@/lib/routes";
import { colors, radii, touchTarget } from "@/lib/theme";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
// Checking again when the tab shows waits this long; pull down to check now.
const RECHECK_MS = 60_000;
// Requests checked at the same time.
const AT_ONCE = 4;

// What the list knows about each request now.
type Live = { job?: CustomerJob; missing?: boolean; failed?: boolean };

export default function MyRequestsScreen() {
  const { requests, loading } = useMyRequests();
  const [live, setLive] = useState<Record<string, Live>>({});
  const [refreshing, setRefreshing] = useState(false);
  const sorted = [...requests].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ids = requests.map((r) => r.id).join(",");
  // When the list was last checked, and which requests it had then.
  const checked = useRef({ at: 0, ids: "" });

  // Checks every request, without its photos (the list doesn't show them)
  // and a few at a time, to go easy on mobile data.
  const check = useCallback(async () => {
    checked.current = { at: Date.now(), ids };
    const list = ids ? ids.split(",") : [];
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
    setLive((before) => Object.fromEntries(results.map(([id, now]) => [id, now.failed && before[id]?.job ? before[id] : now])));
  }, [ids]);

  // Check the requests when the tab shows: straight away when the list has
  // changed, otherwise at most once a minute. In between, show what the
  // request page found, such as a booking just made there.
  useFocusEffect(
    useCallback(() => {
      if (checked.current.ids === ids && Date.now() - checked.current.at < RECHECK_MS) {
        const fresh = jobsSeenSince(checked.current.at);
        if (fresh.length) setLive((before) => ({ ...before, ...Object.fromEntries(fresh.map((job) => [job.id, { job }])) }));
        return;
      }
      void check();
    }, [check, ids]),
  );

  async function pull() {
    setRefreshing(true);
    await check();
    setRefreshing(false);
  }

  if (loading) {
    return (
      <Screen scroll={false}>
        <LoadingView />
      </Screen>
    );
  }

  return (
    <Screen background="canvas" refreshing={refreshing} onRefresh={pull} testID="my-requests">
      {sorted.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No requests yet"
          message="Requests you make in the app appear here, so you can check quotes and book."
          action={
            <Button onPress={() => router.push(requestHref())} testID="requests-start">
              Start a new request
            </Button>
          }
        />
      ) : (
        <View style={{ gap: 12 }}>
          {sorted.map((r) => (
            <RequestRow key={r.id} request={r} live={live[r.id]} />
          ))}
        </View>
      )}
      <AddFromLink />
    </Screen>
  );
}

function RequestRow({ request, live }: { request: MyRequest; live?: Live }) {
  const catalog = useCatalog();
  const job = live?.job;
  const service = getService(catalog, job?.service ?? request.service);
  const sent = job?.quotes.filter((q) => q.status === "sent").length ?? 0;
  const booked = job?.quotes.find((q) => q.status === "accepted");

  async function remove() {
    const ok = await confirm({
      title: "Remove from this list?",
      message: "The request isn't cancelled. You can add it back with its link.",
      confirmText: "Remove",
      destructive: true,
    });
    if (ok) await removeMyRequest(request.id);
  }

  const detail = live?.missing
    ? "We can't find this request any more."
    : job?.status === "open" && sent > 0
      ? `${sent} ${sent === 1 ? "quote" : "quotes"} to compare`
      : (job?.status === "booked" || job?.status === "done") && booked
        ? `With ${booked.business.name}`
        : undefined;

  return (
    <View style={{ flexDirection: "row", borderRadius: radii["2xl"], borderWidth: 1, borderColor: colors.line, backgroundColor: colors.white, overflow: "hidden" }}>
      <Pressable
        onPress={() => router.push(jobHref(request.id))}
        accessibilityRole="button"
        accessibilityLabel={`${job?.title ?? request.title}. ${job ? jobStatusLabels[job.status] : ""}`}
        testID={`request-${request.id}`}
        style={({ pressed }) => ({ flex: 1, flexDirection: "row", gap: 12, padding: 16, paddingRight: 4, backgroundColor: pressed ? colors.canvas : colors.white })}
      >
        <View style={{ width: 40, height: 40, borderRadius: radii.xl, backgroundColor: colors.brand50, alignItems: "center", justifyContent: "center" }}>
          {service ? <ServiceIcon icon={service.icon} size={20} color={colors.brand600} /> : <ClipboardList size={20} color={colors.brand600} />}
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text size="xs" color="inkSoft">
            {[job ? `Request #${job.number}` : undefined, service?.name ?? "Home service", `Sent ${formatDate(job?.createdAt ?? request.createdAt)}`]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <Text weight="semibold" numberOfLines={2}>
            {job?.title ?? request.title}
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
            {job ? (
              <Badge tone={statusTones[job.status]}>{jobStatusLabels[job.status]}</Badge>
            ) : live?.missing ? (
              <Badge tone="danger">Not found</Badge>
            ) : null}
            {detail ? (
              <Text size="sm" color={job?.status === "open" ? "brand700" : "inkSoft"} weight={job?.status === "open" ? "medium" : "normal"}>
                {detail}
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
      <Pressable
        onPress={() => void remove()}
        accessibilityRole="button"
        accessibilityLabel={`Remove ${request.title} from this list`}
        testID={`request-${request.id}-remove`}
        style={({ pressed }) => ({ width: touchTarget + 4, alignItems: "center", paddingTop: 12, backgroundColor: pressed ? colors.canvas : colors.white })}
      >
        <X size={20} color={colors.inkSoft} />
      </Pressable>
    </View>
  );
}

// Adds a request made on the website (or another phone) by its link.
function AddFromLink() {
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
      setText("");
      router.push(jobHref(job.id));
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? "We can't find that request. Check that the link is complete." : errorMessage(e));
    } finally {
      setAdding(false);
    }
  }

  return (
    <View style={{ gap: 12, marginTop: 12, borderRadius: radii["2xl"], backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, padding: 16 }}>
      <TextField
        label="Have a link from the website?"
        hint="Paste your request's link to see it here."
        value={text}
        onChangeText={(value) => {
          setText(value);
          setError(null);
        }}
        placeholder="https://.../jobs/..."
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={() => void add()}
        error={error}
        testID="requests-link"
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        <Button size="sm" variant="secondary" icon={ClipboardPaste} onPress={() => void paste()}>
          Paste
        </Button>
        <Button size="sm" icon={Plus} onPress={() => void add()} loading={adding} loadingText="Adding..." disabled={!text.trim()} testID="requests-add">
          Add request
        </Button>
      </View>
    </View>
  );
}
