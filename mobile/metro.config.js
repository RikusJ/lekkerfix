// Metro bundles the app together with the website's shared modules in
// ../src/lib (imported as "@shared/..."; the alias is in tsconfig.json).
// Packages always come from mobile/node_modules, never the website's.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const projectRoot = __dirname;
const repoRoot = path.resolve(projectRoot, "..");
const escape = (p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const inRepo = (dir) => new RegExp(`^${escape(path.join(repoRoot, dir))}[\\\\/].*`);

const config = getDefaultConfig(projectRoot);

config.watchFolders = [...new Set([...(config.watchFolders ?? []), repoRoot])];
config.resolver.nodeModulesPaths = [path.join(projectRoot, "node_modules")];

// The website's own folders: never bundled, and not watched for changes.
const blockList = config.resolver.blockList;
config.resolver.blockList = [
  ...(Array.isArray(blockList) ? blockList : blockList ? [blockList] : []),
  inRepo("node_modules"),
  inRepo(".next"),
  inRepo(".git"),
  inRepo("src/app"),
  inRepo("src/components"),
  // Server code uses the secret key: it must never reach the app.
  inRepo("src/lib/server"),
  inRepo("src/lib/supabase"),
];

module.exports = config;
