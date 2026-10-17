// Creates the LekkerFix admin account (or makes an existing account an admin).
//
//   npm run create-admin
//   npm run create-admin -- --email you@example.com --name "Your Name"
//
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local
// and asks for anything not given. The password is typed in hidden and is
// never stored anywhere but Supabase.
import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, argv, exit, env } from "node:process";
import { createClient } from "@supabase/supabase-js";

const MIN_PASSWORD = 8;

function loadEnv(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || env[m[1]] !== undefined) continue;
    env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, "$2");
  }
}

function arg(name) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

function fail(message) {
  console.error(`\n${message}`);
  exit(1);
}

// Answers piped in (not typed) are read from one shared reader, so a line
// isn't lost between questions.
let piped;
async function readLine(question) {
  if (stdin.isTTY) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      return await rl.question(question);
    } finally {
      rl.close();
    }
  }
  piped ??= createInterface({ input: stdin })[Symbol.asyncIterator]();
  stdout.write(question);
  const { value } = await piped.next();
  stdout.write("\n");
  return value ?? "";
}

async function ask(question) {
  return (await readLine(question)).trim();
}

// Reads a line without showing what is typed.
function askHidden(question) {
  if (!stdin.isTTY) return readLine(question);
  return new Promise((resolve) => {
    stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          stdout.write("\n");
          exit(130);
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else if (char >= " ") value += char;
      }
    };
    stdin.on("data", onData);
  });
}

async function findUser(db, email) {
  for (let page = 1; page < 100; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) fail(`Couldn't read accounts from Supabase: ${error.message}`);
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
  return null;
}

loadEnv(".env.local");
loadEnv(".env");

const url = env.NEXT_PUBLIC_SUPABASE_URL;
const secret = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !secret) {
  fail(
    "Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to .env.local first (see .env.example and README.md), then run this again.",
  );
}

const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });

console.log("Create the LekkerFix admin account\n");
const email = (arg("email") ?? (await ask("Email: "))).toLowerCase();
if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail("That email address doesn't look right.");

const existing = await findUser(db, email);
const name = arg("name") ?? (await ask(`Your name${existing ? " (Enter to keep it)" : ""}: `));

let password = await askHidden(
  existing
    ? "There's already an account with this email. New password (Enter to keep the current one): "
    : `Password (at least ${MIN_PASSWORD} characters): `,
);
if (password || !existing) {
  if (password.length < MIN_PASSWORD) fail(`Use at least ${MIN_PASSWORD} characters.`);
  const again = await askHidden("Password again: ");
  if (again !== password) fail("The two passwords don't match.");
} else {
  password = "";
}

let userId;
if (existing) {
  const changes = { email_confirm: true };
  if (password) changes.password = password;
  if (name) changes.user_metadata = { ...existing.user_metadata, full_name: name };
  const { error } = await db.auth.admin.updateUserById(existing.id, changes);
  if (error) fail(`Couldn't update the account: ${error.message}`);
  userId = existing.id;
} else {
  const { data, error } = await db.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: name },
  });
  if (error) fail(`Couldn't create the account: ${error.message}`);
  userId = data.user.id;
}

// The database makes a profile for every account; make sure it exists and
// is an admin.
const profile = { id: userId, email, role: "admin", ...(name ? { full_name: name } : {}) };
const { error: profileError } = await db.from("profiles").upsert(profile, { onConflict: "id" });
if (profileError) {
  fail(
    `The account is ready, but it couldn't be made an admin: ${profileError.message}\nCheck that both files in supabase/migrations have been run in the SQL Editor.`,
  );
}

console.log(`\nDone. ${email} is an admin.`);
console.log(`Start the site with "npm run dev", then log in at ${env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/login`);
exit(0);
