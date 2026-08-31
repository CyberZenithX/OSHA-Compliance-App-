# Setup & Testing Guide

A step-by-step guide to getting Mercury — the OSHA Heat Compliance App — running
on your own computer, written for someone who doesn't code.

**Time needed:** about 30–45 minutes, most of it waiting for account signups.

**What you'll end up with:** the app running in your web browser, showing real
temperature data for a real California worksite.

---

## Before you start: the three keys you need

The app talks to three outside services. Each one gives you a long password
called an "API key" that proves the app is allowed to use it. You'll collect
all three in Step 3.

| Service | What it does for the app | Required? |
| --- | --- | --- |
| **FortyGuard** | Supplies the actual temperature and humidity at your worksite | **Yes** — without it, no real data |
| **Mapbox** | Draws the map you click to place your worksite pin | Recommended — without it you type coordinates by hand |
| **Google Gemini** | Rewrites the compliance instruction into one friendly sentence | Optional — the app writes its own sentence without it |

Only Gemini is truly optional. **FortyGuard is the one that matters** — it's the
whole point of the app.

---

## Step 1 — Install Node.js

Node.js is the engine that runs the app. You install it once and never think
about it again.

1. Go to **https://nodejs.org**
2. Download the version labelled **LTS** (it will say something like "20.x LTS"
   or "22.x LTS"). Do not pick "Current".
3. Open the downloaded file and click through the installer, accepting the
   defaults.

**Check it worked.** Open your computer's terminal:

- **Mac:** press `Cmd + Space`, type `Terminal`, press Enter.
- **Windows:** press the Start key, type `PowerShell`, press Enter.

Type this and press Enter:

```
node --version
```

You should see a number like `v20.11.0` or `v22.14.0`.

> **It must be v20.9.0 or higher.** If you see a lower number or an error like
> "command not found", the install didn't work — restart your computer and try
> the installer again.

---

## Step 2 — Get the code onto your computer

If someone already handed you the project folder, skip to Step 3.

Otherwise, in the same terminal window, paste this and press Enter:

```
git clone https://github.com/CyberZenithX/OSHA-Compliance-App-.git
cd OSHA-Compliance-App-
git checkout claude/heat-compliance-monitor-mg344e
```

> If `git` isn't installed, Mac will offer to install it for you — say yes.
> On Windows, install it from **https://git-scm.com** first, then try again.

**Important:** keep this terminal window open. Every command in this guide
assumes you are "inside" this project folder. If you close the terminal, reopen
it and type `cd OSHA-Compliance-App-` to get back.

---

## Step 3 — Collect your three keys

Open a text file (TextEdit, Notepad, anything) and paste each key into it as you
go. You'll need all three in Step 4.

### 3a. FortyGuard key (the important one)

FortyGuard is a private/commercial API, so there's no instant self-signup button
like the others.

1. Go to **https://www.fortyguard.com** and look for API access, developer, or
   hackathon signup. If you're doing this for a hackathon, the event's
   registration page or organizers will provide a key or a signup link.
2. If you can't find a signup path, email **support@fortyguard.com** and ask for
   an API key — mention what you're building.
3. Their API documentation lives at **https://docs-api.fortyguard.com**

Your key will be a long string of letters and numbers. Copy it exactly, with no
spaces before or after.

> **Plan note:** the app requests 3 environmental values per reading, which is
> the maximum the *Basic* plan allows in one request. If you're on Basic, this
> will work as-is. Every reading uses a small number of credits, and the app
> refreshes every 5 minutes while a tab is open — roughly 24 requests per hour.

### 3b. Mapbox key (for the map)

1. Go to **https://account.mapbox.com/auth/signup/** and create a free account.
2. Verify your email when they send you the link.
3. You land on your account dashboard. Look for the section called **Access
   tokens** — there's already one there called **Default public token**.
4. Click it to reveal it and copy it. It starts with `pk.`

> Free tier is generous (tens of thousands of map loads a month). You will not
> be charged for testing, but Mapbox does ask for a credit card on some account
> types — that's normal.

### 3c. Google Gemini key (optional)

1. Go to **https://aistudio.google.com/app/apikey**
2. Sign in with any Google account.
3. Click **Create API key** and copy the result. It usually starts with `AIza`.

> Skip this entirely if you want. The app is built to work without it — it just
> uses its own pre-written sentences instead of AI-written ones.

---

## Step 4 — Put the keys into the app

The app reads its keys from a file called `.env.local`. It doesn't exist yet —
you're going to create it from the provided template.

**In your terminal, inside the project folder, run:**

- **Mac:**
  ```
  cp .env.example .env.local
  open -e .env.local
  ```
- **Windows (PowerShell):**
  ```
  Copy-Item .env.example .env.local
  notepad .env.local
  ```

A text editor opens showing something like this:

```
FORTYGUARD_API_KEY=
GEMINI_API_KEY=
NEXT_PUBLIC_MAPBOX_TOKEN=
```

Paste each key immediately after its `=` sign, with **no spaces and no quote
marks**. The result should look like:

```
FORTYGUARD_API_KEY=fg_live_abc123xyz789
GEMINI_API_KEY=AIzaSyExample1234567890
NEXT_PUBLIC_MAPBOX_TOKEN=pk.eyJ1Ijoic2FtcGxlIn0.abc123
```

Save the file and close the editor.

> ⚠️ **Never share this file or post it online.** These keys are passwords. The
> project is already configured to keep `.env.local` out of GitHub
> automatically, so as long as you only edit this one file you're safe.

---

## Step 5 — Start the app

Two commands. The first one downloads the app's building blocks and takes
1–3 minutes. You only ever need to run it once.

```
npm install
```

Then start the app:

```
npm run dev
```

After a few seconds you'll see something like:

```
▲ Next.js 16.3.3
- Local: http://localhost:3000
✓ Ready in 400ms
```

**Open your web browser and go to `http://localhost:3000`**

> **Leave the terminal window open and running.** That's the app's engine. If
> you close it, the website stops working. To stop the app deliberately, click
> the terminal and press `Ctrl + C`.

---

## Step 6 — Test it

Work through these in order. Each one tells you what you should see, so you can
tell the difference between "working" and "broken".

### ✅ Test 1 — Create a worksite

1. The app should open on a screen titled **Create a Worksite**.
2. Type a name, for example `Fresno Test Site`.
3. **If your Mapbox key worked:** you'll see a map of California. Search for a
   city, or just click anywhere on the map to drop a pin.
   **If you see "Map unavailable":** your Mapbox key is missing or wrong. You
   can still continue — type `36.7378` in Latitude and `-119.7871` in Longitude
   (that's Fresno).
4. Leave **Outdoor** and **Construction** selected.
5. Click **Start Monitoring**.

**Expected:** the button is only clickable once you've entered both a name and a
location. You land on the monitoring dashboard.

### ✅ Test 2 — Real FortyGuard data (the big one)

Look at the **CURRENT CONDITIONS** box at the top of the dashboard.

| What you see | What it means |
| --- | --- |
| A temperature like `78°F` with a humidity percentage | 🎉 **FortyGuard is working.** Real data. Skip to Test 3. |
| `DATA UNAVAILABLE` in a grey box | FortyGuard didn't answer. See the troubleshooting table below. |

Sanity-check the number: compare it against any weather app for the same city
right now. It won't match exactly — FortyGuard measures street-level
temperature, which often reads warmer than an airport weather station — but it
should be in the same neighbourhood. **If it's off by 15°F or more, or looks
like a nighttime temperature in the middle of the day, stop and read the
"Temperature looks wrong" note in troubleshooting.**

### ✅ Test 3 — The compliance logic is real, not guesswork

This is the part that matters most for a demo, and you can test it without
waiting for hot weather. On the dashboard, click **Demo Mode** to expand it.

Click each scenario and confirm what appears:

| Click this | You should see | Why it matters |
| --- | --- | --- |
| `74°F — Normal` | Green **NORMAL**, and it still lists water/shade duties | Below 80°F is not "nothing required" |
| `84°F — Shade Required` | Amber **SHADE REQUIRED**, cites `§3395(d)` | Shade rule kicks in above 80°F |
| `96°F — Construction High Heat` | Red **HIGH HEAT**, cites `§3395(e)`, **no** "Log 10-min cooldown" button | Construction does *not* get the farm break rule |
| `96°F — Agriculture High Heat` | Red **HIGH HEAT — AGRICULTURE**, cites `§3395(e)(6)`, **has** a "Log 10-min cooldown" button | Agriculture *does* get it |
| `Indoor 83°F` | Amber **INDOOR HEAT**, cites `§3396`, plus a note asking you to answer the indoor questions | The app admits when it can't fully decide |
| `Indoor 88°F` | Red **INDOOR HEAT — HIGH-HEAT CONTROLS** | Higher indoor tier at 87°F |
| `Data Unavailable` | Grey **DATA UNAVAILABLE**, no recommendation at all | It never guesses when data is missing |

> Every demo reading is stamped **DEMO DATA** in orange. If you ever see that
> badge, you are not looking at live conditions. Click **Exit demo mode** to go
> back to real data.

**The construction vs. agriculture difference is the single most important thing
to verify** — it's the clearest proof the app follows written regulation rather
than making things up.

### ✅ Test 4 — The "why" panel

With any scenario active, click **Why am I seeing this?**

**Expected:** a panel opens showing the rule that triggered, the required
response, and a clickable link to the official California regulation on
`dir.ca.gov`. Click the link — it should open the real government page.

### ✅ Test 5 — Logging actions

1. Click **Acknowledge**, then **Water confirmed**, then **Shade confirmed**.
   Each button should grey out after clicking.
2. On agriculture high heat, also click **Log 10-min cooldown**.
3. Go to the **Activity** tab.

**Expected:** a timestamped list of everything you just did, newest first, with
the relevant regulation next to each entry.

### ✅ Test 6 — Refreshing

1. Back on **Monitor**, look under the temperature for `Last updated:` and
   `Next update in 4:5x` — the countdown should tick down every second.
2. Click **Refresh now**. The button says "Refreshing…" briefly, then the
   timestamp updates and the countdown resets to 5:00.

**Expected:** clicking Refresh repeatedly does *not* stack up requests — the
button stays disabled while one is in flight.

### ✅ Test 7 — It survives without Gemini

Under the recommended action, look for small grey text reading *"Standard
compliance message (AI summary unavailable)."*

- **If you see it:** Gemini isn't connected — and notice the app still works
  perfectly. That's the intended safety behaviour.
- **If you don't see it:** Gemini wrote that sentence. To prove the fallback
  works anyway, open `.env.local`, put the word `broken` in front of your Gemini
  key, save, and refresh the browser. The grey note should appear and the app
  should carry on normally. Undo the change afterwards.

### ✅ Test 8 — Switching worksite settings

Go to **Worksite**, change Outdoor→Indoor or Construction→Agriculture, and click
**Save Changes**.

**Expected:** you're returned to the dashboard and the compliance status
recalculates for the new setting. Choosing **Indoor** reveals two extra
questions about heat-restrictive clothing and radiant heat — these change which
indoor rule tier applies.

---

## Troubleshooting

| What you see | What's wrong | How to fix it |
| --- | --- | --- |
| `DATA UNAVAILABLE` right after setup | FortyGuard key missing, mistyped, or has spaces around it | Reopen `.env.local`, check the key, save, then **stop the app (`Ctrl + C`) and run `npm run dev` again** — key changes need a restart |
| `DATA UNAVAILABLE` and your pin is outside California | The app deliberately blocks non-California locations | Go to **Worksite** and pick a pin inside California |
| `DATA UNAVAILABLE` that appears only sometimes | FortyGuard took too long to answer | Click **Retry**. If it happens constantly, your plan may be out of credits |
| "Map unavailable — no Mapbox token configured" | Mapbox key missing or mistyped | Fix it in `.env.local` and restart the app. Or just type coordinates manually — everything else works fine |
| `command not found: npm` | Node.js didn't install correctly | Redo Step 1, then restart your computer |
| Browser says "can't connect" | The app isn't running | Check the terminal — it should say `Ready`. If not, run `npm run dev` again |
| Temperature looks wrong (off by 15°F+, or reads like night-time at noon) | Likely a timezone mismatch in the data request | This is a known open question — see below |

### Note: "Temperature looks wrong"

The app asks FortyGuard for the *current hour* using UTC time. FortyGuard's
documentation doesn't state which timezone it expects for that field. If it
actually wants local California time, readings will come from the wrong hour of
the day — which in California is a 7–8 hour offset and can easily be 15–25°F off.

If your readings look consistently wrong in that way, this is almost certainly
the cause, and it's a one-line fix a developer can make in
`lib/fortyguard.ts` (the `currentHourUTC` function — it's the only place that
decision is made). **Flag it rather than working around it: for a compliance
tool, a wrong temperature is worse than no temperature.**

---

## Known issues

Things you may notice that are already known — no need to report them as
mysteries:

1. **The alert sentence can show a slightly stale temperature.** If the
   temperature moves but the compliance status doesn't change (say 96°F → 98°F,
   both "high heat"), the app deliberately reuses the existing alert to avoid
   re-calling the AI. The big number at the top updates; the sentence below may
   still quote the older figure.
2. **In Demo Mode, the site header doesn't follow the scenario.** Running the
   "Indoor 83°F" scenario on an outdoor site still shows "Outdoor · Construction"
   in the header above an "INDOOR HEAT" status. The compliance result is
   correct; only that one line of the header is out of step.
3. **Data is stored only in your browser.** Your worksite and activity log live
   on the one device, in the one browser you used. Clearing your browser data
   erases them, and they don't sync anywhere. That's intentional for a
   prototype — there's no database.

---

## Quick reference

Once you've done the setup once, this is all you need day to day:

```
cd OSHA-Compliance-App-     # go to the project folder
npm run dev                 # start the app
```

Then open **http://localhost:3000**. Press `Ctrl + C` in the terminal to stop.

**Remember:** any time you edit `.env.local`, you must stop and restart the app
for the change to take effect.

---

## A note on what this app is

Compliance guidance comes from a fixed set of rules written from California Code
of Regulations Title 8 §§3395 and 3396 — not from AI judgement. The AI only
rephrases a decision the rules have already made, and the app works fully
without it.

This is a prototype. It is not a substitute for an employer's Heat Illness
Prevention Plan or professional compliance advice.

- Outdoor rule: https://www.dir.ca.gov/title8/3395.html
- Indoor rule: https://www.dir.ca.gov/title8/3396.html
