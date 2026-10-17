// Creates the LekkerFix admin account (or makes an existing account an admin).
//
//   npm run create-admin
//   npm run create-admin -- --email you@example.com --name "Your Name"
//
// Reads NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY from .env.local
// and asks for anything not given. The password is typed in hidden and is
// never stored anywhere but Supabase.
import { existsSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout, argv, env, loadEnvFile } from "node:process";
import { createClient } from "@supabase/supabase-js";

const MIN_PASSWORD = 8;

// Node's own .env reader handles quotes, comments and stray spaces, and leaves
// alone anything already set.
function loadEnv(file) {
  if (existsSync(file)) loadEnvFile(file);
}

function arg(name) {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 ? argv[i + 1] : undefined;
}

// Stops the script with a message. It ends by finishing normally rather than
// calling exit(), which on Windows can crash Node with an "Assertion failed
// ... async.c" line after the message.
class Stop extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.exitCode = exitCode;
  }
}
function fail(message) {
  throw new Stop(message);
}

// The project URL on its own (https://abcdefgh.supabase.co). A copied URL
// sometimes brings along an API path such as /rest/v1/, and supabase-js adds
// its own paths after whatever is there.
function projectUrl(value) {
  return value
    ?.trim()
    .replace(/[?#].*$/, "")
    .replace(/\/(?:rest|auth|storage|functions|realtime|graphql)\/v1(?:\/.*)?$/i, "")
    .replace(/\/+$/, "");
}

// Answers piped in (not typed) are read from one shared reader, so a line
// isn't lost between questions.
let pipedRl, piped;
async function readLine(question) {
  if (stdin.isTTY) {
    const rl = createInterface({ input: stdin, output: stdout });
    try {
      return await rl.question(question);
    } finally {
      rl.close();
    }
  }
  if (!piped) {
    pipedRl = createInterface({ input: stdin });
    piped = pipedRl[Symbol.asyncIterator]();
  }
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
  return new Promise((resolve, reject) => {
    stdout.write(question);
    let value = "";
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    const done = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      stdout.write("\n");
    };
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          done();
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          done();
          reject(new Stop("Cancelled.", 130));
          return;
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
    if (error) {
      fail(
        `Couldn't read accounts from Supabase: ${error.message}\nCheck .env.local: NEXT_PUBLIC_SUPABASE_URL should be your Project URL, like https://abcdefgh.supabase.co, and SUPABASE_SECRET_KEY your secret key (starts with sb_secret_, or the older service_role key).`,
      );
    }
    const user = data.users.find((u) => u.email?.toLowerCase() === email);
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
  return null;
}

async function main() {
  loadEnv(".env.local");
  loadEnv(".env");

  const url = projectUrl(env.NEXT_PUBLIC_SUPABASE_URL);
  const secret = env.SUPABASE_SECRET_KEY ?? env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !secret) {
    fail(
      "Add NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY to .env.local first (see .env.example and README.md), then run this again.",
    );
  }

  if (/supabase\.com\/dashboard/i.test(url)) {
    fail(
      "NEXT_PUBLIC_SUPABASE_URL in .env.local is the address of the Supabase dashboard. Use your Project URL instead, like https://abcdefgh.supabase.co (the Connect button at the top of your project shows it).",
    );
  }

  let db;
  try {
    db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  } catch {
    fail("NEXT_PUBLIC_SUPABASE_URL in .env.local doesn't look right. It should be your Project URL, like https://abcdefgh.supabase.co.");
  }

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
      `The account is ready, but it couldn't be made an admin: ${profileError.message}\nCheck that all the files in supabase/migrations have been run in the SQL Editor, in order.`,
    );
  }

  console.log(`\nDone. ${email} is an admin.`);
  console.log(`Start the site with "npm run dev", then log in at ${env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"}/login`);
}

try {
  await main();
} catch (error) {
  // Ctrl+C or Ctrl+D at a typed question rejects with an AbortError.
  const stop = error?.code === "ABORT_ERR" ? new Stop("Cancelled.", 130) : error;
  if (!(stop instanceof Stop)) throw stop;
  console.error(`\n${stop.message}`);
  process.exitCode = stop.exitCode;
} finally {
  pipedRl?.close();
}
