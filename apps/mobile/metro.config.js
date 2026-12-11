const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");
const mobileOrigin = path.join(projectRoot, "package.json");
const { resolve } = require(
  require.resolve("metro-resolver", {
    paths: [path.dirname(require.resolve("expo/metro-config", { paths: [projectRoot] }))]
  })
);

const SINGLETON_PREFIXES = [
  "react",
  "react-native",
  "react-native-safe-area-context",
  "react-native-screens"
];

function isSingletonModule(moduleName) {
  return SINGLETON_PREFIXES.some(
    (pkg) => moduleName === pkg || moduleName.startsWith(`${pkg}/`)
  );
}

const config = getDefaultConfig(projectRoot);
config.watchFolders = [monorepoRoot];
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, "node_modules"),
  path.resolve(monorepoRoot, "node_modules")
];

const upstreamResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const nextContext = isSingletonModule(moduleName)
    ? { ...context, originModulePath: mobileOrigin }
    : context;
  if (upstreamResolveRequest) {
    return upstreamResolveRequest(nextContext, moduleName, platform);
  }
  return resolve(nextContext, moduleName, platform);
};

module.exports = config;
