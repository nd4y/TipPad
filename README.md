# TipPad

[Русский](README.ru.md) · [Controls and safety](docs/en/guide.md) · [Development](docs/en/development-standard.md)

TipPad lets you send Chaturbate tips from a floating panel with a mouse or one hand on an Xbox or PlayStation controller. Practice offline, then set a confirmation threshold and four sequences for each room in Violentmonkey.

In **TipPad 1.20.1**, choose **Gamepad** or **Mouse** at the top, then choose a mode below. Open **Toys** to check button mappings without spending. Changing input methods or opening **Toys** returns you to **TEST**. A lock beside an amount means it needs confirmation in **LIVE**.

![Sequences and token totals in practice mode](docs/images/series-en.png)

**TipPad starts in English.** To switch to Russian, open **Panel settings** using the sliders in the header and select **Language** → **Русский**. Violentmonkey saves the choice for all rooms. Changing the language leaves live sending off.

## Pulse with either hand

Try [**Pulse**](docs/en/guide.md#pulse-with-a-controller) in **TEST**. Choose **Gamepad** → **Pulse**. For the one-handed shortcut from **Single tips** or **Sequences**, squeeze a trigger fully and click the stick on that side. Hold both for 0.8 seconds and release. Use **LT + LS** or **RT + RS** on Xbox, **L2 + L3** or **R2 + R3** on PlayStation.

- Pick a timed reaction with ←/→, X/B or □/○. Check the amount per tip and the count or **∞**. Tap ↓, A or × to start.
- **Tilt either stick up to shorten the gap or down to lengthen it**, even during a run. Tilt farther to adjust faster. Release to keep the value.
- **Click either stick to stop** and return to **TEST**. To pause or resume, tap LB/RB or L1/R1.

## Quick batch

Open **Pulse** and pick a fixed-duration reaction. Click [**Quick batch**](docs/en/guide.md#quick-batch) or hold →, B or ○ for **0.8 seconds** and release. This toggles the mode without starting it. Set the count (2-100, default 30), then tap ↓, A or × or click **Start**.

**LIVE always requires confirmation of the full batch.** For example, 30 separate `/tip 2` commands cost **60 tokens**. TipPad checks the exact balance change after each tip and skips the wait for the reaction to finish. Try it in **TEST** first.

## Pulse without a tip count

Before starting **Pulse**, hold ↑, Y or △ for 0.8 seconds and release to toggle **∞**. With a mouse, choose **∞ Continuous**. Select **Fixed count** to return to a set number of tips. Start as usual. The 100-tip cap does not apply to **∞**.

You can [switch reactions during an ∞ run](docs/en/guide.md#switch-reactions-during-a-run), even while paused. Use ←/→, X/B on Xbox, □/○ on PlayStation or the two on-screen reaction buttons. The gap stays the same in seconds. Switching sends no extra tip.

**Set a session limit before using ∞ in LIVE.** With the default limit of **0**, the run can spend your entire available balance. Each live start requires separate confirmation, regardless of the room threshold. A new price above the threshold also requires confirmation the first time you select it in that run. Try it first in **TEST**.

## Mouse controls

Select [**Mouse**](docs/en/guide.md#mouse-controls) in the full panel or **Mini**. This tab ignores controller input. Switching between mouse and controller returns you to **TEST**.

- In **TEST**, choose **Single tip** and click a reaction to preview its amount. In **LIVE**, this click can spend tokens immediately.
- Choose **Pulse** → **Fixed count**, pick a reaction with a fixed duration and set the gap after each reaction. For a one-second reaction and a 0.2-second gap, TipPad aims to send every 1.2 seconds. Check the amount per tip and the count before selecting **Start**. You can move the slider during a run.

For a timed run with a fixed count, the room threshold applies to the **whole run**. Actual device timing can vary. For mouse control over fullscreen video, enable **Show in fullscreen player** in **Panel settings**.

## Try the controller without spending

1. Save [demo.html](demo.html) and [TipPad.user.js](TipPad.user.js) in the same folder. Open the HTML file in a desktop browser. The demo has no payment controls.
2. Connect one compatible controller. TipPad ignores Keychron receivers and unsupported devices. Focus the page, press a button and release it. Check the labels in **Auto**. Select **Xbox** or **PlayStation** if needed.
3. In **TEST**, choose **Gamepad** → **Single tips** and tap ↓, A or × to preview 2 tokens. Try each hand separately.
4. To practice [confirmation](docs/en/guide.md#confirm-or-cancel), tap ←, X on Xbox or □ on PlayStation for 20 tokens. This exceeds the demo threshold of 15. Tap LB/RB or L1/R1, release it, then hold the same button for one second. Release it again. The demo spends nothing.
5. Click and hold either stick (LS/RS or L3/R3) for 0.8 seconds. Release it and tap ↓, A or ×. The first sequence simulates three tips of 2. Tap LB/RB or L1/R1 to pause or resume. Another button stops the sequence.

## Install and configure

[Install Stable](https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js) with [Violentmonkey](https://violentmonkey.github.io/). Keep one copy enabled and turn on automatic updates. **Use Stable for regular tipping.** The current Beta is an older build that uses the tip form and lacks newer safeguards. Use it only in test mode. See [updates](docs/en/guide.md#updates).

**[Automatic room profiles](docs/en/guide.md#automatic-room-profiles) default to 15 tokens.** In **LIVE**, single tips up to and including this threshold can go through without further confirmation. This also applies to cached automatic profiles. To confirm each single tip or sequence start, open **Panel settings** → **Auto profiles**, set **Send without confirmation up to** to **0** and select **Apply**. Manually saved profiles keep their own thresholds.

Open a room with VibeMate. You can leave the widget closed. When the room's menu loads, look for **Auto profile · VibeMate** above the buttons. Check the assignments in **Profiles** and try them in **TEST**. Setup leaves live sending off.

TipPad shows device names, connection checks and disconnects reported by VibeMate. **Unknown** and **Saved menu** do not confirm a connection. TipPad keeps the last 64 menus locally and compares **previous → current** on changes and return visits. Closing the widget keeps the saved menu. An incomplete or conflicting VibeMate menu blocks **LIVE** for automatic profiles. Manual profiles keep their assignments.

If the room has no profile, choose **Gamepad** → **Create room profile** to start with a copy of the sample, even in **Mini**. You can also [use the room menu](docs/en/guide.md#toys). Check the recipient, amounts and reaction durations in seconds before saving. Changing an amount resets its duration. Editing just the label preserves it.

**Stable sends tips only through public room chat.** It enters the [Chaturbate command](https://support.chaturbate.com/hc/en-us/articles/360033068272-How-do-I-send-tokens-to-broadcasters) `/tip N`, where `N` is the number of tokens, and clicks the site's chat send button once. It never falls back to the tip form or retries a command. If a charge is unclear, check your balance. For up to 60 seconds, TipPad blocks new live runs and requires [confirmation](docs/en/guide.md#confirm-or-cancel) to repeat a single tip of the same amount in that room, even below the threshold.

**Stopped before sending** means TipPad did not click Send for this tip. If you see **Check chat and balance**, verify the result on the site before repeating the tip.

If you send another tip while the first warning is active, TipPad keeps the repeat warning for the new tip too. After 60 seconds, an older charge can be mistaken for a new one. [Check the result on the site](docs/en/guide.md#confirm-or-cancel) before repeating an uncertain tip, even if the warning is gone.

1. Stay in **TEST** to practice without spending. Open public chat, leave the message box empty and select **Check chat**. This check types and sends nothing.
2. To spend tokens, select **Enable live tips** or use the [one-handed controller gesture](docs/en/guide.md#enable-live-tips-with-one-hand). Check the recipient, confirmation threshold and session limit. Select **Enable** and look for **LIVE**, or select **Cancel** to stay in **TEST**.
3. The threshold covers a single tip or the full cost of a programmed sequence or **Fixed count** run. **Quick batch** and **∞ Continuous** always require confirmation. Outside fullscreen, Esc turns off live sending. Read the [chat instructions](docs/en/guide.md#check-chat-and-enable-live-tips) before enabling payments.

### Enable live tips with one hand

In **TEST**, press the shoulder button and click the stick on the same side. Hold **LB + LS** or **RB + RS** on Xbox (**L1 + L3** or **R1 + R3** on PlayStation) for **1.2 seconds**. When the dialog appears, release both buttons and check the room, threshold and session limit. Hold **only the same shoulder button** for **1 second** to confirm. Another button or a 10-second timeout cancels the request.

## Toys

Open [**Toys**](docs/en/guide.md#toys) to compare token costs per minute, even without a room profile. Look for ranges such as levels 1-4 for **Random** and 5-20 seconds for **Random time**. Neither has a fixed countdown or per-minute cost. TipPad can also read recognizable public chat notices and broadcaster messages locally or use a menu you paste. These options work without VibeMate. Select **Gamepad** to return to controller mode.

Select **Preview profile** to review up to 12 single-tip amounts. Saving replaces all 12 assignments and keeps the room's threshold and sequences. This makes the profile manual. A new manual profile created here starts with a confirmation threshold of 0 and no programmed sequences. The menu and countdown cannot confirm a payment or a device response.

## Session controls

Open **Session** to [set a token limit across all rooms](docs/en/guide.md#session-limit). The default session limit is **0** (unlimited). TipPad still adds up the amounts of all tips attempted through TipPad until you confirm **New session**. Check your account for actual charges.

TipPad checks all VibeMate widgets for the room. When it sees a running **Auto Tip**, TipPad warns you and shows sent and remaining amounts when the counter is readable. These amounts stay outside TipPad's session total. TipPad stops or blocks live sequences while the warning is active. Single tips and **TEST** remain available.

In **Session**, choose the vibration strength and events. Vibration is off by default. Open **Controllers** to check which controller TipPad selected, see button presses and test vibration.

Keep all rooms on the same host in the same browser profile. Only one of those tabs can send at a time. After switching tabs, enable sending again manually. Without Web Locks, the browser can only run **TEST**.

## Adjust the floating panel

With controller input active, **double-click either stick** (LS or RS, L3 or R3) to collapse or expand the visible panel, even without a room profile. Press and release the same stick twice. Holding it for 0.8 seconds switches between single tips and sequences.

Drag the dotted header to move the panel, or focus the header and use the arrow keys. Open **Panel settings** using the sliders in the header to [choose a corner, scale and idle opacity](docs/en/guide.md#floating-panel).

The panel is hidden by default when the player goes fullscreen. To keep it visible, turn on **Show in fullscreen player** under **Panel settings**.

**Live sending can stay on even when the panel is hidden.** The [controller gesture](docs/en/guide.md#enable-live-tips-with-one-hand) works even with the panel hidden in fullscreen. Only confirm if you can see the dialog. If you collapsed the panel to **+**, expand it first. In fullscreen with a visible panel, **Alt+Y** opens the confirmation in **TEST** or turns off sending in **LIVE**. Entering or leaving fullscreen keeps your sending mode and stops the current sequence. With the panel hidden, a short prompt shows the mode, amount and any confirmation request. To turn off live sending, double-click the same stick. The browser may intercept Esc. See [fullscreen controls](docs/en/guide.md#fullscreen-player).

**Mini** keeps the amounts and current sending mode visible. In the full panel, open **Controls and safety** for shortcuts. The action bar stays at the bottom as you scroll. The minus button collapses the panel to a small, movable TipPad button. Press **+** to expand it. If you drag the panel, open **Panel settings** or collapse the panel, live sending turns off and stays off until you enable it again.

## Transfer settings

In the full panel, select **Import / export**. Before importing, choose **Export YAML** to back up all saved profiles, the interface language, controller layout, panel settings, automatic profile threshold, session limit and vibration preferences to a local file. Keep it private. It contains room names and amounts. The export includes available automatic profiles as ordinary assignments. After import, these assignments take priority over new menus. The file excludes menu history, device status, the session total and the tab lock.

To [import settings](docs/en/guide.md#transfer-settings), click **Choose YAML** and review the changes. Check the box only if you approve the proposed profile replacements, a higher automatic profile threshold or a raised or removed session limit. Select **Import**. Live sending stays off. Check the practice mode indicator and the amounts, then reload other room tabs.

## Project status

TipPad is experimental. It targets desktop Chromium browsers with Violentmonkey and the site's split chat layout. A changed layout can prevent sending. There is no packaged release.

Target controllers include Xbox (including Elite Series 2), DualShock 4, DualSense and DualSense Edge. The browser must report `mapping="standard"` and at least 16 buttons. If it reports multiple compatible controllers, TipPad blocks controller input. Offline tests simulate the controller and chat. Physical controllers and live tip delivery remain unverified. See the [button map](docs/en/guide.md) before using a new controller.

Profiles stay in userscript storage. TipPad uses the room's public chat and does not ask for credentials. To report a problem, open a GitHub issue with synthetic values and the browser and script versions. Keep personal room names, balances and session data out of reports.

No license has been granted for the application code. The bundled development toolkit has its [own license](.standards/LICENSE).
