// The requests made on this phone. Customers don't have accounts: a
// request's id is its private link, so the app keeps the ids (with enough
// to list them offline) in AsyncStorage. Newest first.
//
//   const { requests, loading } = useMyRequests();
//   await addMyRequest({ id, title, service, createdAt });
import { useSyncExternalStore } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { CustomerJob } from "@shared/types";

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

function emit(requests: MyRequest[]) {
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
