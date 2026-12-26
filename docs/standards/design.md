# Design rules

For everyone who changes a screen in [`prototype/apps/web`](../../prototype/apps/web). The values are in [`src/theme/`](../../prototype/apps/web/src/theme/tokens.css).

## The idea

**Content is solid, controls are glass.** Lists and cards lie on a calm ground. Only what floats above them is glass: tabs, menus, sheets, notices, the pack counter. Apple gives the [same rule](https://developer.apple.com/design/human-interface-guidelines/materials.md) for its Liquid Glass.

| Rule | Reason |
|---|---|
| Never put glass on a card or on other glass | Text on glass on text is hard to read |
| Green means "yes" or "the next step", nothing else | The eye finds it at once |
| Red means "something went wrong" or "this ends something", and always comes with words | Nobody ends something by accident; a question comes first |
| Other colours come only from the medicine pictures | They help to recognise a medicine. They are invented: no real packages |
| A number that matters is large, and a text beside it says the same | It can be read at arm's length, and by a screen reader |
| Colour is never the only sign | Add a word or a sign, such as ✓ |
| Controls stay where they are | Only the pack counter takes the place of the tabs, while a medicine is chosen |
| What the pharmacist needs next appears in the same place | No scrolling at the counter |
| What the person can do next is visible without scrolling | Pictures and numbers get smaller to make room for it |
| A notice never says something that stands nowhere else | It leaves after 8 seconds, and people miss it |
| Several notices form a deck: the newest in front, at most five, and one button unfolds them | A busy pharmacy still sees its page |
| Rising notes are good news, falling notes are not. Only a reservation repeats | A pharmacist knows without looking whether it is urgent |

## Themes

There are two, light and dark, with the same names in `tokens.css`. Use the names (`--paper`, `--ink`, `--accent`), never a colour value in a component. Check each change in both.

## Movement

- Use `--soft` for things that arrive, and `--spring` for things that were touched.
- Use `--away` for things that leave. They get smaller until nothing is left; nothing disappears at once.
- What takes the place of something else grows out of it. The tabs and the pack counter are one piece of glass that changes its height.
- Move only position, size and opacity.
- Do not fade an element that is glass: while it fades, the browser cannot show what is behind it. Move or scale it.
- "Fewer effects" and the setting of the device for less motion switch all of it off.

## Glass in different browsers

Chrome, Edge and other browsers built on Chromium also bend the background at the rim (`lens.tsx`). Safari and Firefox cannot do that and show clear blurred glass. Both must look finished.

## Typeface

[Leraw](https://fontsource.org/fonts/leraw/about) (SIL Open Font License), stored in the app. It has every letter of Kurdish (ڕ ڵ ۆ ێ ە), Arabic and Latin. Rubik and Readex Pro miss Kurdish letters. Vazirmatn has them too; Leraw's large numbers are stronger.

## Before a pull request

1. Look at the changed screens after the **last** change: both themes, three languages, phone and laptop.
2. Run `pnpm build && pnpm test:browser`. The tests find weak contrast, cut or broken words, overlaps, small buttons, and pages that are too wide at 320 px or with text of twice the size.
3. Put screenshots in the pull request.
