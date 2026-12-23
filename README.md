<h1 align="center">Hollis</h1>

<p align="center"><b>Your website doesn’t need another chat bubble. Give it a man with a television for a head.</b></p>

<p align="center">
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-8c2f14"></a>
  <img alt="React Three Fiber" src="https://img.shields.io/badge/React_Three_Fiber-9-171a17">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-171a17">
  <a href="#contributing"><img alt="Pull requests welcome" src="https://img.shields.io/badge/pull_requests-welcome-8c2f14"></a>
</p>

<p align="center"><img src="docs/hollis.webp" width="800" alt="Hollis wakes up, greets the visitor, follows the cursor with his screen eyes, and smiles at a compliment"></p>

Hollis is an open-source 3D host for websites. Visitors wake him up, ask him questions and leave
their details. He watches the cursor, reads along as they type, smiles at compliments, and falls
asleep if they ignore him for 25 seconds.

**There is no 3D model in this repo.** The television, the knitted jumper, the glowing face, the
swinging cables and every sound are generated in code when the page loads.

## Try it

You need a recent version of Node.js.

    git clone https://github.com/TarunKayat/hollis.git
    cd hollis
    npm install
    npm run dev

Then tell him he’s brilliant, ask if he gets the football, or type something rude.

## What’s inside

- **A character that feels heavy.** Eyes move first, then the head, then the shoulders, each on its own spring.
- **Real cable physics.** A small rope simulation drives the leads and the coiled cord.
- **A face drawn in a shader.** Blinks, smiles, thinking eyes, a talking mouth, scanlines and a proper tube warm-up.
- **Moods.** Asleep, waking, greeting, listening, thinking, speaking, delighted and bored.
- **A contact form people might enjoy.** He asks for name, need and budget one at a time, then hands over a card.
- **No AI, no API key, no server.** The conversation is keyword matching over one JSON file you can edit.
- **Accessible.** Keyboard control, screen-reader text, reduced motion, and a drawn Hollis for browsers without WebGL.

## How it works

| Part | File |
| --- | --- |
| Springs, blinking and poses | [`src/scene/Rig.ts`](src/scene/Rig.ts) |
| The face shader | [`src/scene/screen.ts`](src/scene/screen.ts) |
| Cable simulation | [`src/scene/Cable.ts`](src/scene/Cable.ts) |
| Shoulders and roll neck | [`src/scene/bust.ts`](src/scene/bust.ts) |
| Television | [`src/scene/standin.ts`](src/scene/standin.ts) |
| Wool and enamel textures | [`src/scene/textures.ts`](src/scene/textures.ts) |
| Conversation and states | [`src/store.ts`](src/store.ts) |
| Sound | [`src/sound.ts`](src/sound.ts) |

Built with Vite, TypeScript, React Three Fiber, drei, GSAP and Zustand.

Other commands: `npm run build` type-checks and builds to `dist/`, and `npm run check:model` validates
a model of your own. Add `?static` to the address to see the version without WebGL.

## Make him yours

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

## Contributing

Issues and pull requests are welcome. Good places to start:

- a new head: a radio, a lamp, a washing machine
- new moods or screen faces
- dialogue in other languages
- testing on real phones and reporting the frame rate

Run `npm run build` before opening a pull request. If you put Hollis, or a relative of his, on your
own site, open an issue with the link. He’d like to see it.

## Licence

[MIT](LICENSE). Use it, change it and ship it, including commercially; just keep the licence notice.

Third-party parts keep their own licences: the Draco decoder in `public/draco` is Apache 2.0, the
Gloock and Schibsted Grotesk fonts are under the SIL Open Font License, and GSAP uses its own
[standard licence](https://gsap.com/standard-license/).
