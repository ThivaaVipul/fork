# Fork

**Walk both roads before you choose one.**

### [Try it: thivaavipul.github.io/fork](https://thivaavipul.github.io/fork/)

Fork is an interactive way to think through a decision. Write two options on a signpost and each becomes a road. As you walk it, your answers change the land around you. It never tells you what to do; it helps you notice what you already think. In English, සිංහල and தமிழ்.

[![A road splitting in two: one side dull and flat, the other steep and bright](docs/start.png)](https://thivaavipul.github.io/fork/)

## How it works

1. **Walk each road.** Six short questions, answered by dragging a slider or the sun itself: what it gives you, what you leave behind, whether you could turn back, and how it feels in 10 days, 10 months and 10 years.
2. **Watch the land change.** Sunlight is how good it feels, trees are what you gain, rocks are what you leave behind, steep hills are choices that are hard to undo, and fog is what you don't know yet.
3. **See both roads together,** and go back to clear any fog.
4. **Flip a coin, once.** What you feel when it lands often says more than the coin does.
5. **Seal a letter to yourself** and open it in a month, six months or a year to see how it turned out.

![A traveller and a dog on a sunny road, with a question below](docs/walk.png)

You can also brush the trees, push the fog around and pet the dog. Everything works from the keyboard too, and the drifting and swinging stop for people who ask their device for less motion.

## Privacy

There is no server, account, tracking or AI. Everything you write stays in your browser's storage, and the fonts are served from this repo.

A letter's link holds the whole letter. It is packed, **not encrypted**: anyone with the link can read it, and the opening date is a promise to yourself, not a lock.

## Run it

There is nothing to install or build.

```bash
npm start   # serves the folder at http://localhost:8080 (uses Python 3)
npm test    # needs Node 20 or later
```

| File | What it holds |
|---|---|
| `src/model.js` | Questions, answers, letters and dates. No page code, fully tested |
| `src/lang/` | Every word on the page, one file per language |
| `src/scene.js` | Draws the landscape on a canvas |
| `src/app.js` | Screens, saving and movement |

## Languages

To correct a translation, edit the text in `src/lang/si.js` or `src/lang/ta.js`. To add a language, copy `src/lang/en.js`, translate it, then add it to `LANGS` in `src/app.js`, to the switch in `index.html` and to the tests, which check that nothing is missing. Letters open in any language.

## Hosting

`.github/workflows/site.yml` tests every push and publishes `main` to GitHub Pages. Turn it on once under **Settings → Pages → Source: GitHub Actions**.

## Licence

Code and art: [MIT](LICENSE). Fonts, all under the SIL Open Font License: [Stick No Bills](fonts/OFL-StickNoBills.txt) by Mooniak, drawn from Sri Lankan street signs, [Overpass](fonts/OFL-Overpass.txt), [Anek Tamil](fonts/OFL-AnekTamil.txt) and [Noto Sans Sinhala](fonts/OFL-NotoSansSinhala.txt).
