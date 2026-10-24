// The requests made on this phone. A request's id is its private link, with
// or without a customer account, so the app keeps the ids (with enough to
// list them offline) in AsyncStorage. Newest first.
//
//   const { requests, loading } = useMyRequests();
//   await addMyRequest({ id, title, service, createdAt });
//
// A signed-in customer also has the requests saved to their account, on any
// device. The phone's requests are saved to the account when they sign up
// or log in (see src/lib/auth.tsx) and whenever syncAccountRequests() runs.
// Then the account's list is the one to show; the phone's list keeps
// working as before, and stays when they log out.
//
//   const accountRequests = useAccountRequests(); // null until loaded, or signed out
//   await syncAccountRequests();
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CustomerJob, RequestListItem } from "@shared/types";
import { api } from "./api";

const STORAGE_KEY = "lekkerfix.myRequests.v1";

export type MyRequest = {
  id: string;
  title: string; // as shown in the list, such as "Geyser leaking"
  service: string; // category slug
  createdAt: string; // ISO date
};

type Snapshot = { requests: MyRequest[]; loading: boolean };

let snapshot: Snapshot = { requests: [], loading: true };
const listeners = new Set<() => void>();
let loaded: Promise<void> | null = null;

// Counts changes to the phone's list, so a sync that read an older list
// isn't taken as up to date (see syncAccountRequests).
let phoneChanges = 0;

function emit(requests: MyRequest[]) {
  phoneChanges++;
  snapshot = { requests, loading: false };
  for (const listener of listeners) listener();
}

function isMyRequest(value: unknown): value is MyRequest {
  const r = value as MyRequest | null;
  return Boolean(r && typeof r.id === "string" && typeof r.title === "string" && typeof r.service === "string");
}

function load() {
  loaded ??= AsyncStorage.getItem(STORAGE_KEY)
    .then((raw) => {
      const list: unknown = raw ? JSON.parse(raw) : [];
      emit(Array.isArray(list) ? list.filter(isMyRequest) : []);
    })
    .catch(() => emit([]));
  return loaded;
}

async function save(requests: MyRequest[]) {
  emit(requests);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(requests)).catch(() => {});
}

// Remembers a request made on this phone (again moves it to the top).
export async function addMyRequest(request: MyRequest) {
  await load();
  await save([request, ...snapshot.requests.filter((r) => r.id !== request.id)]);
}

// Updates the saved title or service, such as after loading the request.
export async function updateMyRequest(id: string, changes: Partial<Omit<MyRequest, "id">>) {
  await load();
  if (!snapshot.requests.some((r) => r.id === id)) return;
  await save(snapshot.requests.map((r) => (r.id === id ? { ...r, ...changes } : r)));
}

// Forgets a request on this phone. The request itself isn't touched.
export async function removeMyRequest(id: string) {
  await load();
  await save(snapshot.requests.filter((r) => r.id !== id));
}

export async function getMyRequests() {
  await load();
  return snapshot.requests;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  void load();
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => snapshot;

export function useMyRequests() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

// The latest answer the request page had for each request (without its
// photos), so My requests can show it without asking LekkerFix again.
const seen = new Map<string, { job: CustomerJob; at: number }>();

export function rememberJob(job: CustomerJob) {
  seen.set(job.id, { job: { ...job, photos: [] }, at: Date.now() });
}

// The requests the request page has shown since `at` (a Date.now() time).
export function jobsSeenSince(at: number) {
  return [...seen.values()].filter((s) => s.at > at).map((s) => s.job);
}

// --- The signed-in customer's account ------------------------------------------

// The most request ids the API saves in one go.
export const MAX_CLAIM = 50;

let accountRequests: RequestListItem[] | null = null;
const accountListeners = new Set<() => void>();
// Bumped on sign-out, so an answer for the previous account is dropped.
let generation = 0;
type Synced = { requests: RequestListItem[]; added: number };
let syncing: { generation: number; phoneChanges: number; promise: Promise<Synced> } | null = null;
// Account syncs and saves run one after another, so an older answer never
// replaces a newer list.
let queue: Promise<unknown> = Promise.resolve();

function inTurn<T>(task: () => Promise<T>) {
  const run = queue.then(task);
  queue = run.catch(() => {});
  return run;
}

function emitAccount(requests: RequestListItem[] | null) {
  accountRequests = requests;
  for (const listener of accountListeners) listener();
}

// The ids of this phone's newest requests, for saving to a new account.
export async function phoneRequestIds() {
  return (await getMyRequests()).slice(0, MAX_CLAIM).map((r) => r.id);
}

// For a signed-in customer only: saves this phone's requests that aren't in
// the account yet to it, then keeps the account's list (newest first) for
// useAccountRequests(). `added` says how many were saved just now. Requests
// in someone else's account are skipped. Throws an ApiError. Calls made
// while a sync runs share it, unless the phone's list changed since it
// started (addMyRequest): then a new sync runs after it.
export function syncAccountRequests() {
  if (syncing && syncing.generation === generation && syncing.phoneChanges === phoneChanges) return syncing.promise;
  const mine = generation;
  const promise = inTurn(async (): Promise<Synced> => {
    if (mine !== generation) return { requests: [], added: 0 };
    const known = new Set((accountRequests ?? []).map((r) => r.id));
    const local = (await getMyRequests())
      .map((r) => r.id)
      .filter((id) => !known.has(id))
      .slice(0, MAX_CLAIM);
    const answer = local.length ? await api.claimRequests(local) : { ...(await api.getAccountRequests()), added: 0 };
    if (mine === generation) emitAccount(answer.requests);
    return { requests: answer.requests, added: answer.added };
  }).finally(() => {
    if (syncing?.promise === promise) syncing = null;
  });
  syncing = { generation: mine, phoneChanges, promise };
  return promise;
}

// For a signed-in customer only: saves these requests (at most MAX_CLAIM)
// to the account, like api.claimRequests, and keeps the account's updated
// list for useAccountRequests(). Use it for the request screen's save and
// "add from a link". Throws an ApiError.
export function claimToAccount(ids: string[]) {
  const mine = generation;
  return inTurn(async () => {
    const answer = await api.claimRequests(ids.slice(0, MAX_CLAIM));
    if (mine === generation) emitAccount(answer.requests);
    return answer;
  });
}

// Forgets the account's list, when the phone signs out. The phone's own
// list stays.
export function clearAccountRequests() {
  generation++;
  syncing = null;
  emitAccount(null);
}

function subscribeAccount(listener: () => void) {
  accountListeners.add(listener);
  return () => {
    accountListeners.delete(listener);
  };
}

const getAccountSnapshot = () => accountRequests;

// The requests in the signed-in customer's account, as last synced: null
// until syncAccountRequests() has answered, and when signed out.
export function useAccountRequests() {
  return useSyncExternalStore(subscribeAccount, getAccountSnapshot, getAccountSnapshot);
}
