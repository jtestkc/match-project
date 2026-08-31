const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

const config = getDefaultConfig(__dirname);

// Force the entire React family (the `react` package AND its subpaths such as
// `react/jsx-runtime` / `react/jsx-dev-runtime` / `react/cjs/*`) plus
// `react-native` to the project's own installed versions (react 18.2.0 +
// react-native 0.74.0).
//
// Expo ships a NESTED `react` of a different version. If a `react/*` subpath
// leaks into the bundle, it mismatches RN 0.74's renderer and the root render
// crashes with:
//   "Cannot read property 'useId' of null"
//   "Cannot read property 'recentlyCreatedOwnerStacks' of undefined"
// (withDevTools(App) / AppContainer). Redirecting every `react/*` subpath to
// the project's react eliminates the mismatch.
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === 'react-native' || moduleName === 'react' || /^react\//.test(moduleName)) {
    const pkg = moduleName === 'react-native' ? 'react-native' : 'react';
    const sub = moduleName === 'react-native' ? '' : moduleName.slice('react'.length); // '' or '/jsx-runtime'
    const pkgRoot = path.dirname(
      require.resolve(pkg + '/package.json', { paths: [__dirname] })
    );
    const target = sub ? path.join(pkgRoot, sub) : pkgRoot;
    return context.resolveRequest(context, target, platform);
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
