# Ducktory design system

Shared Svelte 5 components, design tokens, and Tailwind CSS styles for Ducktory.

## Using the source

Check out `main` alongside the consuming application. Import components from
[`src/index.ts`](src/index.ts) and load [`src/styles.css`](src/styles.css) once
from the application entry point. Keep the source directory in the build and
watch paths so local changes are picked up.

The application provides Svelte, Tailwind CSS, `@fontsource-variable/outfit`,
`@lucide/svelte`, `@ui-sdk/core`, `@ui-sdk/svelte`, `clsx`, and `tailwind-merge`.
See [Matara](https://github.com/arig-si/matara) for a consumer.

## Origin and license

The initial `src/` tree is an unchanged copy of
[Matara's design system at a38f8a0](https://github.com/arig-si/matara/tree/a38f8a0c71687ed33a5994f9050137116740ff67/assets/ducktory/design-system).
Copyright 2026 Engineering Freedom Ltd. Distributed under the
[Apache License 2.0](LICENSE). See [NOTICE](NOTICE).
