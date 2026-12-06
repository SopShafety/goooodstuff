# ESLint Runs on TypeScript 6 Next to the TypeScript 7 Build

The build uses TypeScript 7 (`tsc -b`). TypeScript 7 has no JavaScript compiler API in its npm package, and `typescript-eslint` 8 needs that API to parse TypeScript (peer range `>=4.8.4 <6.1.0`). So the ESLint config lives in a small npm workspace, `tools/eslint-config/`, that depends on TypeScript 6. npm installs that TypeScript 6 copy inside the workspace, so the build still uses TypeScript 7. The root `eslint.config.js` only re-exports the workspace config. A root `overrides` entry gives `ts-api-utils` the same TypeScript 6 copy, because npm would otherwise hoist it next to TypeScript 7.

The config uses the non-type-checked `typescript-eslint` recommended rules, so ESLint does not type check. `tsc -b` in `npm run build` still does the type check.

## Considered Options

- **Downgrade the whole project to TypeScript 6**: One TypeScript version, but the build loses TypeScript 7.
- **Wait for the `typescript-eslint` TypeScript 7 backend**: It needs TypeScript 7.1 or later and is experimental.
- **Use a linter that does not need the TypeScript API (for example Oxlint)**: Issue #9 asks for ESLint with `typescript-eslint`.

## Consequences

- `npm ci` installs the workspace. Add or update ESLint plugins and configs in `tools/eslint-config/package.json`, not in the root.
- When `typescript-eslint` supports TypeScript 7, move the config back to the root and remove the workspace and the `ts-api-utils` override.
