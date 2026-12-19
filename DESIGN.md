---
name: Strays Under Cover
description: "A phone-first map app for a winter night. One piece of artwork carries the story: a stray under a streetlamp, covered with a jute sack."
colors:
  night: "#0B1023"
  paper: "#141C38"
  raised: "#1B2546"
  ink: "#EEF2FA"
  ink-soft: "#A8B4D2"
  lamp: "#FFB454"    # lamplight means help: primary buttons, focus, "claimed"
  coral: "#FF6F5B"   # someone is still waiting
  cover: "#2F8B80"   # covered
typography:
  display: "Bricolage Grotesque 600, tight tracking"
  body: "Hind 400 and 500, 17px"
rounded: { input: 14px, card: 24px, button: 999px, chip: 999px }
---

# Strays Under Cover design system

The artwork, mark and layout are original to this project and drawn in code. The structure of this file follows the DESIGN.md convention collected in VoltAgent/awesome-design-md.

## Who it is for
Someone on a pavement at dusk with a phone in one hand, and a volunteer deciding in ten seconds whether to go. One action per screen, big targets, plain words.

## Rules
- **Winter first.** The home headline states tonight's low and how many strays have no bedding.
- **Night only.** One theme, deep indigo. The app is used on a cold evening, and the map is dark too.
- **Lamplight is help.** Amber is the one action colour. Coral and teal mark state, always with a word beside them.
- **One signature picture.** The streetlamp scene plays on the home screen and again when a report is covered. It also fills the empty state. Nothing else competes with it.
- **The ladder** is a thermometer column: volunteers within 1 km, further out, coordinator. A mark lights only when that alert is on record.
- **Map:** dark style, India's political view. Pins carry the report's photo with a ring in the state colour. Public pins are approximate and say so.
- **On a phone** the claim and "Cover is down" buttons stay docked at the bottom.

## Motion
Each movement explains something.

| Moment | What moves | Why |
|---|---|---|
| Home, first view | The dog shivers, the sack comes down, the light warms | The whole product in three seconds |
| Report covered | The same sack drapes, the night turns warm, once | Rare moment, worth marking |
| Waiting and claimed | A ring empties with the time left | How long until more people hear, or the claim lapses |
| Photo check | A band of light passes over the photo | Rekognition is working |
| New pin | Drops in and rings out three times | Volunteers nearby are being told |
| Buttons | Press to 97% | The tap registered |

- Only `transform`, `translate`, `scale`, `rotate`, `opacity` and `filter` animate (the countdown ring also animates its dash offset).
- Curves are custom ease-outs. Small feedback stays under 200 ms; story moments run longer.
- `prefers-reduced-motion` turns all of it off and shows the finished picture.
- Looping motion in the artwork and diagram has a pause button.

## Where the rules came from
- `design-motion-principles`: ask whether it should move at all, enter with opacity, rise and blur, press scale, reduced motion on everything.
- `emilkowalski/skills` (emil-design-eng, read as reference): custom ease-out curves, short durations for frequent actions.
- `pbakaus/impeccable` (animate, read as reference): one authored focal moment, hover moves a child and not the card.
- `frontend-design` skill: draw from the subject's own materials (jute, lamplight, fog) and spend the boldness in one place.

## Voice
Plain and calm. "Bring cover", "claim", "covered". No guilt, no alarm, no promises about an animal's health. Every screen carries "Bedding, not handling."

## Quality gates
1. Real browser at 390 and 1280 wide: nothing clipped or overflowing.
2. Text contrast at least 4.5:1, large text 3:1.
3. Keyboard reaches every control, with a visible focus ring.
4. No placeholder text and no console errors.
