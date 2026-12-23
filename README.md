# Hollis

A website hosted by a man with a television for a head. Visitors wake him up, ask him questions
and leave their details, and he watches the cursor while they do it.

![Hollis, a figure in a rust roll-neck jumper with an old cream television for a head](docs/hollis.jpg)

- **Built in code.** The character, textures, lighting and sounds are all generated. No model or image files.
- **Physical movement.** Eyes, head and shoulders follow on separate springs, and the cables are simulated.
- **Scripted conversation.** Keyword matching against one JSON file. No AI service, API key or server needed.
- **Accessible.** Keyboard control, screen-reader text, reduced motion, and a drawn version without WebGL.

Made with Vite, TypeScript, React Three Fiber, drei, GSAP and Zustand.

## Run it

You need a recent version of Node.js.

    git clone https://github.com/TarunKayat/hollis.git
    cd hollis
    npm install
    npm run dev          # local development
    npm run build        # type-check and build to dist/
    npm run check:model  # validate public/hollis.glb

Add `?static` to the address to preview the version for browsers without WebGL.

## What to edit

| To change | Edit |
| --- | --- |
| Everything Hollis says, and what he understands | `src/dialogue.json` |
| Site name, contact email or form endpoint | `src/site.config.ts` |
| Logo | replace `public/logo.svg` |
| Colours, type and layout | `src/styles.css` |

The projects, studio details and logo are invented samples. Replace them before launch.

With `email` and `endpoint` both empty, visitors can only copy their brief. Set `endpoint`
to receive `{ name, need, budget }` as a JSON POST, or `email` to offer a pre-filled email.
The flow does not ask for a reply address, so an endpoint alone gives you no way to answer.

## Adding a finished model

Save it as `public/hollis.glb`. It replaces the procedural character at the next load. If the
file is missing or incomplete, the procedural one stays and the reason is logged to the console.

- Required nodes: `body` (shoulders and jumper), `head` (child of `body`, pivot at the top of the neck),
  `screen` (the glass, child of `head`) and `aerial` (child of `head`, pivot at its base). Optional: `lamp`.
- He faces +Z with Y up. The base of the neck sits at the origin and the shoulders are about 3 units wide.
- UV-map `screen` so 0 to 1 covers the glass from the front. Its material is replaced: the face is drawn live.
- Rest pose: upright, looking straight ahead.
- The simulated cables belong to the procedural character. Model your own if you want them on the GLB.
- Keep it under 5 MB. Draco and Meshopt compression both work, for example:
  `npx @gltf-transform/cli optimize in.glb public/hollis.glb --compress meshopt --texture-compress webp`

## Licence

[MIT](LICENSE). Use it, change it and ship it, including commercially; just keep the licence notice.

Third-party parts keep their own licences: the Draco decoder in `public/draco` is Apache 2.0, the
Gloock and Schibsted Grotesk fonts are under the SIL Open Font License, and GSAP uses its own
[standard licence](https://gsap.com/standard-license/).
