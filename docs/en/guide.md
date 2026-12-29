# Using TipPad

[Русский](../ru/guide.md) · [Quick start](../../README.md)

In **TipPad 1.20.1**, choose **Gamepad**, **Mouse** or **Toys** at the top. The next row shows the modes for your input method. Changing input methods or opening **Toys** returns you to **TEST**. For shortcuts, open **Controls and safety** in the full panel. Set your spending limit in [**Session**](#session-limit).

## Interface language

TipPad defaults to English regardless of your browser language. To switch to Russian, open **Panel settings** using the sliders in the header, then select **Language** → **Русский**. To switch back, open **Настройки панели** and select **Язык** → **English**.

The change takes effect immediately. Violentmonkey saves it for all rooms. In the offline demo it lasts until you reload the page. Your custom labels and sequence names stay as written. After switching languages, TipPad is in practice mode (**TEST** in English, **ТЕСТ** in Russian).

## Updates

Use [Stable](https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js) for regular use. Violentmonkey checks the selected channel when automatic updates are enabled globally and for TipPad. Clear any custom update or download URLs that override the script's settings.

**Use Beta only in test mode.** The current Beta is an older version that uses the tip form and lacks newer safeguards such as the session limit. Stable hides the Beta link behind a warning.

1. Stop any sequence and press Esc in all room tabs. In the full panel, **Updates** shows the running version and channel. The offline demo has no update controls.
2. To switch channels, use the link in **Updates**. For Beta, read the warning and check **Show Beta link** first. Confirm replacement in Violentmonkey. Automatic checks install only newer versions.
3. Keep the existing script installed so the same profile and button settings remain available. Reload all room tabs and check **TEST**, the version, the recipient and the amounts. To check for new versions now, use the update command in Violentmonkey.

## Pulse with a controller

Select **Gamepad** in **TEST**. You can control a run with either hand. You need a room profile and at least one reaction with a fixed duration.

Select **Pulse** or use one of the combinations below. Squeeze the trigger fully and click the stick on the same side. Hold both for **0.8 seconds** and release them. Check that **Pulse** is active before you press a direction or face button. Repeat the gesture while idle to return to **Single tips**.

Choose **Fixed count** for timed tips with a set count, [**∞ Continuous**](#pulse-without-a-tip-count) to keep going until stopped or out of funds, or [**Quick batch**](#quick-batch) to skip the wait between effects. Check the selection before starting.

![Pulse controls with the reaction, gap and total cost](../images/pad-pulse-en.png)

| Action                       | Left hand        | Right hand            |
| ---------------------------- | ---------------- | --------------------- |
| Enter or exit on Xbox        | LT + LS          | RT + RS               |
| Enter or exit on PlayStation | L2 + L3          | R2 + R3               |
| Previous / next reaction     | Tap ← / →        | Tap X / B or □ / ○    |
| Toggle batch before starting | Hold → for 0.8 s | Hold B or ○ for 0.8 s |
| Change tip count             | Tap ↑            | Tap Y or △            |
| Toggle ∞ before starting     | Hold ↑ for 0.8 s | Hold Y or △ for 0.8 s |
| Start                        | ↓                | A or ×                |
| Pause or resume              | LB or L1         | RB or R1              |
| Stop and return to **TEST**  | Click LS or L3   | Click RS or R3        |

**Tilt either stick up to shorten the gap or down to lengthen it.** For timed pulses, you can adjust it before starting and during the run. [Quick batch](#quick-batch) has no gap setting. A slight tilt changes the gap slowly in 0.1-second steps. Tilt farther for faster changes. The [range](#set-the-rhythm) expands automatically. Release the stick to keep the value. TipPad ignores small movements near the center to prevent drift.

**For timed pulses with a fixed count, check the full cost before starting.** Tap the count button to cycle through 5 → 10 → 20 → 50 → 100 → 2 → 5. The confirmation threshold and session limit apply to the entire run. If prompted, [tap and then hold the same shoulder button](#confirm-or-cancel). Release it after confirmation.

With a fixed count, pressing any D-pad or face button during playback stops the run and returns TipPad to **TEST**. In **∞**, the [reaction buttons](#switch-reactions-during-a-run) stay active. Stopping cannot reverse a payment already attempted. As with mouse control, a menu change, a reported disconnect or a visible VibeMate **Auto Tip** run stops live pulses.

## Quick batch

In **Pulse**, pick a reaction with a fixed duration. **Quick batch** sends separate tips of the same amount without waiting for the reaction to finish. For example, 30 separate `/tip 2` commands cost **60 tokens**. Practice in **TEST** without spending tokens.

![Quick batch with the selected reaction, tip count and total cost](../images/batch-en.png)

- **With a mouse**, click **Quick batch** and enter a number from 2 to 100 in the batch's own **Tips** field. The default is **30**.
- **On a controller**, hold →, B or ○ for **0.8 seconds** and release to turn the mode on or off without starting. A short tap still changes the reaction. Tap ↑, Y or △ to cycle through 2, 5, 10, 20, 30, 50 and 100 tips. Holding it for 0.8 seconds and releasing switches to **∞** and turns off the batch.

Check the recipient, amount per tip and total. Click **Start** or tap ↓, A or ×. **LIVE always requires confirmation of the entire batch**, even if the total is below the room threshold. Click **Send** or use the [one-handed confirmation gesture](#confirm-or-cancel).

Click **Pause** or **Resume**, or tap LB/RB or L1/R1. Click **Stop** or press either stick to stop.

There is no interval to set. In **LIVE**, TipPad sends the next tip only after the balance drops by exactly the previous tip amount. An error stops the batch without a retry. The site may limit the rate. TipPad cannot guarantee that the room queues every reaction or that the device responds.

## Pulse without a tip count

Select **∞ Continuous** before starting to run without a tip count. Try it in **TEST** without spending tokens or using the session allowance.

**Set a [session limit](#session-limit) before using ∞ in LIVE.** A session limit of **0** leaves spending uncapped. The run can spend your entire available balance.

1. Choose a reaction and check the amount per tip. Before starting, hold ↑, Y or △ for **0.8 seconds** and release to turn **∞** on or off. A short tap in **∞** restores the previous count. With a mouse, select **∞ Continuous** or **Fixed count**.
2. Tap ↓, A or ×, or click **Start**. In **LIVE**, each **∞** start requires separate confirmation, even for one token per tip. Check the recipient and amount. Use the [shoulder button gesture](#confirm-or-cancel) with either hand or click **Send** in the mouse dialog. This approves the starting price for this run.
3. Adjust the gap with a stick or slider as usual. Tap LB/RB or L1/R1 to pause or resume. To stop, click either stick, select **Stop** or press Esc if TipPad receives it. Any other controller button except the shoulder and reaction buttons also stops the run.

Before each live tip, TipPad checks that both the balance and any remaining session allowance cover a full step. With 5 tokens left and a 2-token step, TipPad sends twice, leaves 1 token and returns to **TEST**. It never reduces a tip to spend the remainder. The usual menu, connection, balance and Auto Tip checks still apply. TipPad never retries an uncertain payment.

### Switch reactions during a run

**Only ∞ supports switching during playback, even while paused.** Choose the previous or next reaction with ←/→, X/B on Xbox, □/○ on PlayStation or the two on-screen reaction buttons. TipPad lists fixed-duration reactions from lowest to highest price. The list does not wrap around. A higher price does not guarantee a stronger effect.

![Selecting Medium during an infinite Pulse run](../images/switch-en.png)

Switching sends no extra tip. The new price applies to the next step that TipPad has yet to prepare. The gap stays the same in seconds, even if it exceeds the new reaction's usual range. For example, with a 0.2-second gap, switching from Low (1 s) to Medium (5 s) and back changes the target interval from **1.2 s → 5.2 s → 1.2 s**. Check the prices in the current room menu.

- In **TEST**, switch freely. In **LIVE**, a price at or below the room threshold or already confirmed **during this run** takes effect without another prompt.
- For a new price above the threshold, tap the direction or face button and release it. Hold **the same button for 1 second**, then release. With a mouse, click the separate confirmation button.
- TipPad waits for confirmation before starting the next step. A command already in preparation can still go through at the previous price. **After 7 seconds without confirmation, the run stops.** If the balance or remaining session allowance cannot cover the full next tip, TipPad stops without lowering the price.

## Mouse controls

Select **Mouse** in the full panel or **Mini**. This tab works without a controller and ignores controller input. Switching between mouse and controller returns you to **TEST**. For fullscreen video, enable **Show in fullscreen player** in **Panel settings** first.

![Mouse panel in Mini with a selected reaction, gap and total cost](../images/mouse-en.png)

Check the buttons against the room's [toy menu](#toys) or saved profile. Try **Single tip** in **TEST** by clicking a reaction. For real tips, check the [room profile](#choose-a-room-profile), then [enable live tips](#check-chat-and-enable-live-tips). In **LIVE**, clicking a reaction in **Single tip** can spend tokens immediately.

In **Mouse** → **Pulse**, choose **Fixed count**, [**∞ Continuous**](#pulse-without-a-tip-count) or [**Quick batch**](#quick-batch). Only the first two use the gap slider.

### Set the rhythm

1. Choose **Pulse** and select a reaction with a fixed duration. **Random** and **Random time** have no reliable duration for this mode.
2. Adjust **Gap after effect** in 0.1-second steps. The initial gap is 20% of the reaction duration. Before starting, choosing a different duration keeps the same proportion within the slider's range. Expand the range for longer breaks.
3. For **Fixed count**, enter 2-100 tips (default 5). Check the pace and cost per tip. For a fixed count, also check the total. Five tips of 2 tokens cost 10 tokens. The threshold and session limit apply to the **full 10 tokens**. Select **Start**.
4. Adjust the gap during the run, or select **Pause**, **Resume** or **Stop**. If TipPad has already started typing a chat command (about 70 ms before sending), the new gap takes effect on the next cycle. Stopping cannot reverse a tip already attempted. These settings are temporary.

| Reaction | Default gap | Normal range | Extended range | Default interval between sends |
| -------- | ----------- | ------------ | -------------- | ------------------------------ |
| 1 s      | 0.2 s       | 0.1-1 s      | 0.1-5 s        | 1.2 s                          |
| 5 s      | 1 s         | 0.1-5 s      | 0.1-25 s       | 6 s                            |

For longer effects the normal range caps at 60 seconds and the extended range at 300 seconds. If entering fullscreen hides the panel, TipPad disables live mouse tips.

**The target interval is the reaction duration plus the gap.** For a one-second reaction, a 0.5-second gap means a tip every 1.5 seconds. TipPad counts from the previous click on the chat send button. It waits for the expected balance decrease before sending again. A late step shifts the schedule forward. TipPad never sends extra tips to catch up.

Network delays and the room's queue can change the actual gap. TipPad cannot measure when the toy starts or stops. A reported disconnect, a menu change or a visible VibeMate **Auto Tip** run stops live pulses. If the balance check fails, check your account before [trying again](#confirm-or-cancel).

## Check the controller in practice mode

Connect one compatible controller. The browser must report `mapping="standard"` and at least 16 buttons for it. TipPad ignores Keychron and other unsupported devices. You can leave a Keychron Link receiver plugged in even if the browser lists it as a joystick.

If the browser reports two compatible controllers, controller input stays disabled. Disconnect the extra controller, then press and release a button on the remaining one in **TEST**. Check the room profile if the panel shows no tip amounts.

Open **Controllers** to see the devices reported by the browser, which one TipPad selected and why others were skipped. Press and release a button to check its label. To test the motors, first set a strength above 0 in **Session**, then select **Test vibration** in **Controllers**. Support depends on the controller, connection and browser.

TipPad targets Xbox controllers including Elite Series 2, DualShock 4, DualSense and DualSense Edge. Physical devices remain unverified. Check any paddle remapping in **TEST**. TipPad does not rely on separate paddle or touchpad inputs.

**Auto** uses the name or ID reported by the browser. If detection fails, the panel shows both sets of labels. Select **Xbox** or **PlayStation** to change the button names and prompts. The buttons keep their original functions. Violentmonkey saves this preference for the script. Changing it stops the current sequence and switches off live sending.

| Action                | Xbox       | PlayStation |
| --------------------- | ---------- | ----------- |
| Down, right, left, up | A, B, X, Y | ×, ○, □, △  |
| Shoulder buttons      | LB, RB     | L1, R1      |
| Triggers              | LT, RT     | L2, R2      |
| Stick clicks          | LS, RS     | L3, R3      |

## Floating panel

![Panel settings with 100% scale, 60% idle opacity and the top right corner selected](../images/appearance-en.png)

Drag the dotted header to move the panel. To move it with the keyboard, press Tab until the header has focus, then use the arrow keys.

1. Open **Panel settings** using the sliders in the header.
2. Choose one of the four corners or leave the panel in place. Adjust the scale (70-130%) and idle opacity (20-100%). The panel becomes fully opaque when you hover over it, focus a control inside it or see a confirmation prompt.
3. Turn on **Show in fullscreen player** to keep the panel visible over the video. Turn it off to hide the panel in fullscreen. It is off by default.
4. Select **Reset** to restore the default appearance. Select **Done** to close the settings.

**Mini** keeps the amounts and sending mode visible. You can still open **Session** or select **Create room profile** in a room without a profile. As you scroll, the action bar stays at the bottom with **Check chat** and **Enable live tips** in **TEST**, or pause and stop controls during a run. Select **Full** to restore the full layout. Press the minus button to collapse the panel to a small, movable TipPad button. Press **+** to expand it.

When the panel is visible, you can collapse or expand it with either hand. **Press and release the same stick twice** (LS or RS on Xbox, L3 or R3 on PlayStation). Each press lasts 30-300 ms. Wait 50-450 ms between the first release and the second press. Leave all other buttons released. You can use either stick to expand the panel, even if you used the other one to collapse it.

The double-click works without a room profile. It is disabled while you edit, while a dialog is open or while a sequence is active. Holding a stick for 0.8 seconds still switches between **Single tips** and **Sequences**.

**Live sending turns off if you drag the panel, open its settings or collapse it.** It stays off when you close the settings or expand the panel. To enable it again, use **Enable live tips** or the [controller gesture](#enable-live-tips-with-one-hand) and confirm.

Violentmonkey remembers the position, scale, idle opacity, fullscreen visibility and whether the panel is compact or collapsed. These settings apply to all rooms. The offline demo keeps them until you reload the page.

## Fullscreen player

**With a controller, you can still spend tokens while the panel is hidden.** To use [Mouse](#mouse-controls), keep the panel visible. Live sending stays on when you enter or leave fullscreen, even if the browser expands just the video. Switching from **TEST** to **LIVE** still requires your confirmation.

1. In **Panel settings**, choose whether to show TipPad in fullscreen. [Check chat](#check-chat-and-enable-live-tips) in the room first. You can enable live tips before going fullscreen, select **Enable live tips** on a visible panel or [use the controller](#enable-live-tips-with-one-hand) with the panel hidden. Wait for a visible confirmation dialog. If the panel is collapsed to **+**, expand it first.
2. Release all controller buttons. Use the player's fullscreen button. F11 changes the browser window. When the panel is hidden, a short prompt shows the mode, amount and any required confirmation.
3. **With the panel visible**, press **Alt+Y** if the browser's video player intercepts clicks. In **TEST**, the shortcut opens TipPad's confirmation prompt with **Cancel** focused. Review the details, press **Tab** to focus **Enable**, then press **Enter** to approve. In **LIVE**, **Alt+Y** turns off live sending.
4. **To turn off live sending with the panel hidden, press and release the same stick twice.** This also works while a confirmation is pending. The panel settings stay unchanged. The browser may use Esc just to exit fullscreen. Check for **TEST** before assuming sending is off.

Entering or leaving fullscreen stops the current sequence and cancels pending requests to enable live sending or confirm a tip. Holding a button across the switch does not complete a tip. Release all buttons and press again.

If the switch interrupts command entry or a balance check, TipPad turns off live sending. If the outcome is unclear, check your balance on the site. TipPad never retries automatically.

Keep the room tab focused. If using a controller, keep it connected. TipPad still needs to verify the recipient and identify the public chat controls. If the player hides required controls, exit fullscreen and check the room, chat and sending mode.

## Choose a room profile

TipPad starts in **TEST** and checks the visible room name against the page address. If either is missing, the panel may stay hidden. Open the standard split chat layout. If you use VibeMate, check for an [automatic room profile](#automatic-room-profiles) first.

If the room has no profile, choose **Gamepad** → **Create room profile**. This opens a copy of **demo_room** with the room name filled in. You can also [use the room menu](#toys). Check the recipient, amounts and threshold. A zero threshold requires confirmation for each tip, run and new price in **∞**.

For each button, enter **Tokens** and **Effect**. In **Sec**, enter a whole number of seconds (1-86400) for a timed reaction or 0 for an unknown duration. Select **Save**. Changing the amount clears the duration. Renaming the effect keeps it. Set the amount to 0 to disable the button.

Violentmonkey stores room names, amounts, labels, durations, thresholds and patterns with this script. Deleting a profile removes its entry from script storage. The practice template is reserved. Demo edits only last until you reload the local page.

## Automatic room profiles

![Automatic VibeMate profile with single-tip amounts in practice mode](../images/auto-room-en.png)

1. Open a room with VibeMate. You can leave its widget closed. Once TipPad detects a complete menu for that room, it creates and selects a profile unless you already have one that takes priority.
2. Look for **Auto profile · VibeMate** above the button grid. Open **Profiles** to review the room and amounts. TipPad assigns the 12 lowest available amounts in ascending order and disables any empty slots. The default confirmation threshold is **15 tokens**. Automatic profiles start without sequences.
3. Try the buttons in **TEST**. Automatic setup never sends a tip. To spend tokens, you must still [enable live tips](#check-chat-and-enable-live-tips) and confirm. If the automatic assignments change, TipPad switches back to **TEST**. Check the new amounts before enabling live tips again.

TipPad reads the VibeMate 1.6.2 widget's page elements, including hidden elements inside an open shadow DOM. The room name must match exactly. TipPad never clicks VibeMate controls. On a first visit, the widget may not have loaded a menu yet. Until there is one, use the sample profile or [read a menu in Toys](#toys).

### Set the automatic profile threshold

**The default threshold is 15 tokens**, including for automatic profiles restored from the cache. Once **LIVE** is on, single tips up to and including the threshold can be sent without further confirmation. Starting **Quick batch** or **∞** always requires confirmation. The [repeat confirmation rule](#confirm-or-cancel) still applies.

1. Open **Panel settings** using the sliders in the header. Find **Auto profiles**.
2. In **Send without confirmation up to**, enter a whole number from 0 to 999999. Use **0** to confirm each single tip, each run and each new price in **∞**.
3. Select **Apply**. All automatic profiles share this setting. Manually saved and imported profiles keep their own thresholds.

For example, with a threshold of 15, a 15-token tip normally goes through on release and a 16-token tip requires the [tip confirmation gesture](#confirm-or-cancel). The [session limit](#session-limit) still applies. Setting the threshold to 0 requires confirmation for each single tip or sequence start. Setting the session limit to 0 removes the overall spending cap.

### Which profile takes priority

Saving a profile manually, importing it or saving a sequence for the room keeps your assignments in place when a new VibeMate menu arrives. **Auto** in **Toys** only changes how TipPad reads the menu.

TipPad caches the 64 most recent VibeMate menus locally. It can restore a profile after you close the widget, reload the page or return to the room. Look for the **Saved menu** label when using cached data. A remembered device name does not establish a current connection. If a VibeMate menu is present but incomplete or conflicts with the automatic profile, TipPad blocks **LIVE**. Wait for a complete menu and check the amounts again.

Hiding the widget keeps its data available. If the widget supplying the current menu disappears from the page entirely during **LIVE**, TipPad stops tips that depended on it. Check the saved prices before enabling tips again.

To remove a profile and its cached menu, open **Profiles**, select the room, choose **Delete** and confirm. Automatic setup stays off for that room until the next visit. If VibeMate provides a matching menu then, TipPad can create a fresh profile.

## Toys

![Example room menu with reaction times and token costs](../images/toys-en.png)

Open **Toys** to see which single tips match a room's reaction menu. You can view the menu without a room profile or VibeMate. Reading it does not send tips.

**Opening Toys turns off live sending.** With a profile selected, press a mapped controller button to highlight the matching reaction without spending tokens. Select **Gamepad** to return to controller mode. You must enable live sending again before spending tokens.

TipPad compares confirmed menus as they change, including when you revisit a room with a saved VibeMate menu. **Menu changed** shows **previous → current**. Check the current button labels before tipping. If automatic assignments change, TipPad turns off **LIVE**. Manually saved assignments stay in place.

### Where the menu comes from

TipPad reads text on the page locally. Menu detection makes no network requests and uploads no data.

- **Public chat.** TipPad recognizes certain notices and messages from the broadcaster. It ignores regular viewer messages. A connection status lasts 90 seconds and a reaction menu lasts 10 minutes from detection. Older messages may already be on screen when you open the room.
- **VibeMate 1.6.2.** TipPad can read device names and basic reactions from the widget even when it is closed, provided that its data is present and the room name matches. [Cached menus](#automatic-room-profiles) are marked separately.
- **Saved profile.** If there is no menu, TipPad can show assignments with saved durations or random ranges. These entries provide no connection status.

The main panel shows device names and the status reported by VibeMate. Watch for **Checking toys…** and **Disconnected**. Neither **Unknown** nor a cached menu confirms a connection. The time shown is the time since TipPad read the information. The event itself may be older.

### Paste a menu

Choose **Paste menu**, enter one row per reaction and select **Read menu**. Separate the token amount, reaction name and duration with `|`.

```text
2 | Low | 1 s
99 | Wave | 15 s
```

Supported reaction names include `Low`, `Medium`, `High`, `Ultra high`, `Earthquake`, `Fireworks`, `Pulse`, `Wave`, `Random` and `Random time`. **Toys** shows reported ranges, for example levels 1-4 for `Random` or 5-20 seconds for `Random time`. Neither has a fixed countdown or a cost per minute.

Opening the paste box disables live tips and pauses controller input. Close the box after reading the menu. The pasted menu temporarily takes priority. Choose **Auto** in **Toys** to return to automatic detection.

### Compare costs and prepare a profile

The rate in tokens per minute assumes one tip as soon as the previous reaction ends, with no pauses. For a range, TipPad uses the lowest available amount after accounting for exact commands. A 99-token reaction lasting 15 seconds costs `99 × 60 / 15 = 396` tokens per minute at that pace. TipPad marks the lowest rate for the same reaction. This comparison never schedules tips.

1. If you want to keep the previous assignments, [export a YAML backup](#transfer-settings) first.
2. Select **Preview profile**. An exact command takes priority over a range. For example, if `2` selects Wave and `2-10` selects Low, the first available Low amount is 3. TipPad uses the first available amount from each range and fills the slots with the 12 lowest amounts in ascending order. Unused slots are disabled.
3. Review the amounts, labels and durations. Select **Save** to replace all 12 single-tip assignments for this room. An existing profile keeps its threshold and sequences. A new manual profile created with **Preview profile** starts with a threshold of 0 and no sequences. Saving makes this a manual profile and includes it in the usual YAML export.

For a fixed duration, TipPad highlights the latest matching reaction and estimates the remaining time from the simulated tip in **TEST** or the chat command in **LIVE**. The timer receives no signal from the device. It cannot confirm a charge or physical response and never changes the amount, confirmation rules or session limit.

## Check chat and enable live tips

![Confirmation with the room, threshold and session budget](../images/live-en.png)

Stable uses the [Chaturbate chat command](https://support.chaturbate.com/hc/en-us/articles/360033068272-How-do-I-send-tokens-to-broadcasters) `/tip N`, where `N` is a whole number of tokens. For each tip, TipPad enters the command in public room chat and clicks the chat send button once. It never uses the separate tip form or retries a command.

1. In **TEST**, choose **Gamepad** or **Mouse** and open the room's public chat. Leave the message box empty and move focus out of it. Select **Check chat**. This checks the controls without typing or sending anything.
2. Select **Enable live tips** or [use the controller](#enable-live-tips-with-one-hand). Check the recipient, room confirmation threshold and session limit in the dialog. With the pointer, select **Enable** to proceed or **Cancel** to stay in **TEST**. Switching modes or losing focus cancels a pending request.
3. Look for **LIVE** before spending tokens. Leave public chat open and the input empty between tips.

TipPad stops if you have a draft, private messaging is active, it cannot identify a single set of public chat controls or another script changes the command before sending. Save your draft elsewhere if needed. Return to public chat and repeat **Check chat**. If the result of a previous attempt is unclear, check your balance first.

If a single tip stops, read the message before you try again.

- **Stopped before sending** means TipPad did not click Send. Fix the issue shown, then check the chat before enabling live tips again.
- **Check chat and balance** means a tip may already have gone through. Verify the result on the site first. Any attempt that reached Send still counts toward your session total.

If TipPad cannot save the balance check, the attempt still counts. Check the site before repeating the tip. If a write fails and TipPad cannot restore its records, compare **Session** with the site balance before continuing. A YAML backup contains neither the session total nor recent attempts.

### Enable live tips with one hand

Select **Gamepad** in **TEST** with all buttons released. If the panel is collapsed to **+**, expand it first by pressing **+** or double-clicking either stick. A panel hidden by fullscreen can stay hidden. You must be able to see the confirmation dialog.

| Controller  | Left hand | Right hand |
| ----------- | --------- | ---------- |
| Xbox        | LB + LS   | RB + RS    |
| PlayStation | L1 + L3   | R1 + R3    |

1. Choose one side. Press its shoulder button and click the stick straight down within half a second of each other. Hold both together for **1.2 seconds**.
2. When the dialog opens, **release both buttons**. Check the room name, confirmation threshold and session limit. Wait until the prompt names the button to hold.
3. Hold **only the same shoulder button** for **1 second**. For example, after **RB + RS**, release both and then hold **RB** alone. Release it and check for **LIVE**.

Complete the gesture within 10 seconds of the dialog opening. Another button, an early release during the final hold or a timeout cancels the request. If you cannot read the dialog, let it expire and exit fullscreen. Enabling live tips alone sends nothing. Use the separate [tip confirmation gesture](#confirm-or-cancel) if a tip or a fixed-length run costs more than your threshold. Starting **Quick batch** or **∞** with the controller in **LIVE** always requires this gesture.

## Session limit

![Session limit of 300 tokens and three vibration cues at 60%](../images/session-en.png)

Open **Session** to set a token limit across all rooms. TipPad tracks the total since the last manual reset. The default session limit of **0** allows any total. The room threshold works independently.

- TipPad adds each live tip to the total immediately before clicking the chat send button, even with the limit off. **TEST** does not spend tokens or increase the total. An uncertain result still counts. Check actual charges on the site.
- A fixed-length sequence, including repeats, must fit the remaining allowance before it starts. Each step counts only when attempted. With 20 tokens left, a sequence of 2, 5 and 10 can start. Stopping after the first step leaves 18. With 16 tokens left, the same sequence cannot start. With **∞**, each step must fit the remaining allowance.
- Reloading a tab, turning off live sending, changing the limit, importing settings or updating the script keeps the total. To reset it, select **New session** and confirm. Resetting the counter cannot reverse a payment.

- Reaching the limit turns off live sending. Raising or removing a limit via import requires ticking a box in the preview.

## Vibration

![Xbox selected, Keychron ignored and pressed buttons shown](../images/devices-en.png)

In **Session**, choose a strength from 0% to 100%. The default is 0% (off). You can enable separate signals for a confirmation request, acceptance of the gesture and live sending turning off. **Vibration never confirms a charge.** Use [controller diagnostics](#check-the-controller-in-practice-mode) to test the response.

## Sending from one tab

Only one room tab can send at a time. Switching tabs turns off live sending. Check the recipient and [enable live tips](#check-chat-and-enable-live-tips) again in the new tab. No tab takes over automatically.

Keep all rooms on the same host in one browser profile. TipPad uses Web Locks for tabs on the same origin (scheme, host and port). Without Web Locks, live sending is blocked and **TEST** remains available.

Across subdomains, TipPad also checks which tab owns live sending in the script's shared storage. Updates may arrive late, so avoid starting live sending simultaneously on different subdomains. Other installations, browsers and devices have independent totals and locks.

If you see **Tip history changed**, TipPad has switched to **TEST**. It found an unexpected record before sending or could no longer match the balance change to a single saved attempt. Check your recent tips on the site and the **Session** total before enabling live tips again. Missing records cannot be recovered from YAML.

## Transfer settings

![Preview of a local YAML file with a practice profile](../images/transfer-en.png)

Open **Import / export** in the full panel. The file contains room names and amounts. Keep it private and use only synthetic data in bug reports. The file cannot enable live sending.

The export includes available automatic profiles as ordinary button assignments. Importing them makes them manual profiles. Later VibeMate menus cannot overwrite those assignments. The YAML file excludes menu history and device status.

The optional top-level field `autoLimit` stores the shared automatic profile threshold, for example `autoLimit: 15`. An older file without this field leaves the current setting unchanged. An increase requires checking the approval box in the preview.

The top-level YAML field `language` selects the interface language. Use `language: "en"` for English or `language: "ru"` for Russian. Older files without this field preserve your current language.

The YAML field `panel.fullscreen` stores fullscreen visibility. When importing an older file without this field, TipPad keeps the current setting.

The YAML field `controls.limit` stores the session limit and `controls.strength` stores vibration strength. The switches `controls.request`, `controls.confirm` and `controls.stop` enable the three signals. The session total and tab lock stay local. Importing a file never resets the counter or transfers control to another tab.

1. **Back up your current settings before importing.** Select **Export YAML** to download a local file with all saved room profiles, amounts, confirmation thresholds, intervals and sequences, plus the interface language, controller layout, panel appearance, automatic profile threshold, session limit and vibration preferences.
2. Click **Choose YAML** and open a UTF-8 `.yaml` or `.yml` file up to 1 MiB. If you edit a copy, follow the exported format. TipPad supports a subset of YAML with fields and block lists indented by two spaces per level. Tags and aliases are unsupported.
3. Review the changes before checking the approval box. It is required to replace an existing profile, increase the automatic profile threshold or raise or remove the session limit.
4. Select **Import**. TipPad adds new profiles, replaces approved profiles and updates only the settings included in the file. Other rooms keep their profiles.
5. Check the practice mode indicator (**TEST** or **ТЕСТ**), recipient, amounts, thresholds and session limit. Reload other open room tabs so they use the new settings. In the offline demo, imported settings last until you reload the page.

## Send one tip

Choose **Gamepad** → **Single tips**. The table shows the sample profile. If your room uses another profile, check the amounts displayed in TipPad.

Use one side at a time. For the last two rows, hold the shoulder button or fully press the trigger before tapping a direction or face button. Release all controls between actions.

| Hold           | ↓ / A / × | → / B / ○ | ← / X / □ | ↑ / Y / △ |
| -------------- | --------: | --------: | --------: | --------: |
| None           |         2 |         5 |        20 |        25 |
| LB/RB or L1/R1 |         3 |         6 |         9 |        12 |
| LT/RT or L2/R2 |        10 |        30 |        40 |        60 |

Try both sides in **TEST** first. [Enable live tips](#check-chat-and-enable-live-tips) only when you intend to spend tokens. For a single tip, a click on the chat send button indicates an attempt. Check your balance on the site to verify the charge.

## Confirm or cancel

A lock beside an amount means confirmation is required in **LIVE**. The room threshold applies to a single tip or the full cost of a programmed sequence or **Fixed count** run. Amounts at or below it normally go through on a click or button release. **Quick batch** and **∞ Continuous** always require separate confirmation. [Switching reactions in ∞](#switch-reactions-during-a-run) has its own confirmation gesture. The session limit always applies.

In **TEST**, you can practice the controller gesture when a single tip, programmed sequence or **Fixed count** run exceeds the room threshold. For example, with a threshold of 15, five tips of 15 prompt you to confirm a total of 75. Mouse previews start without the payment dialog. Neither input sends a chat command or increases the session total in **TEST**.

**If TipPad cannot verify the exact balance decrease, check your balance on the site.** For up to 60 seconds after the attempt, new live runs are blocked across rooms, including Pulse and Quick batch. Repeating a single tip of the same amount in that room requires extra confirmation, even below the threshold. TipPad never retries automatically.

If you press **Start** during a hold, the panel shows the remaining time. The countdown can end early if TipPad sees the expected balance drop. **Wait over** only means the hold has ended. Check your balance and start the sequence manually.

**When two tips overlap**, a balance change alone cannot identify the recipient. For example, you send 2 tokens in one room, switch rooms and send 2 more before the first debit appears. If the balance then drops by 2, TipPad still asks for confirmation before repeating 2 in the second room. Each attempt has its own 60-second window. This also applies when both tips are in the same room.

For a single tip, the warning can clear early if chat clears the command normally, **LIVE** stays on and TipPad sees the exact balance drop within five seconds. This requires no other pending attempt or detected Auto Tip. If TipPad stops with **Check chat and balance**, enabling **LIVE** again does not clear the warning.

**The warning expires after 60 seconds.** TipPad sees the shared balance without a transaction ID. If an earlier tip takes longer than a minute to appear, or another payment changes the balance by the same amount, TipPad can mistake that change for the new tip and clear its warning. Check the result on the site before repeating an uncertain tip, even if the warning is gone.

In **Mouse**, check the recipient and amount in the confirmation dialog, then confirm or cancel with the mouse. If a previous charge is uncertain, check the site balance first.

To confirm a single tip or start a run with a controller, tap one shoulder button (LB/RB or L1/R1) for 40-400 ms, release for 65-900 ms and hold the same button for one second. Complete the gesture within seven seconds. For a sequence, release within two seconds after confirmation.

Switching browser tabs, losing focus or disconnecting the controller turns off live sending. Esc does the same when TipPad receives the key. See [Floating panel](#floating-panel) for the effects of moving, resizing and collapsing the panel.

## Program a sequence

![Sequence editor with a 17-token total](../images/editor-en.png)

**Check for VibeMate Auto Tip before starting a live sequence.** TipPad checks all VibeMate widgets for the room. When it sees an active Auto Tip panel, TipPad displays a warning and shows the sent and remaining amounts if it can read the counter. These amounts stay outside TipPad's session total. During the conflict, TipPad blocks new live sequences and stops an active one. Single tips and **TEST** remain available. Stopping a sequence cannot undo an attempted payment.

Choose **Gamepad** → **Sequences** or, from **Single tips**, press either stick (LS/RS or L3/R3) for 0.8 seconds and release. Click a row to edit it. To run it, tap the corresponding direction or face button. For example, `2@1;5@2;10` sends 2, waits one second, sends 5, waits two seconds and sends 10. An amount without an explicit delay uses the common interval. The last delay only applies if another cycle follows.

A programmed sequence can send up to 100 tips per run. Amounts are integers from 1 to 999999. Intervals are whole seconds from 1 to 3600. The site may impose additional limits. The threshold applies to the sum of all cycles. Confirm the complete cost and verify that the balance is visible. The preview adds up the delays. Actual time includes processing.

Tap a shoulder button (LB/RB or L1/R1) between steps to pause and again to continue. During command entry this cancels the run. A submitted step still needs a balance check. In a programmed sequence, any other gamepad button, **Stop** or Esc (if TipPad receives it) stops the run.

After each command, TipPad waits up to five seconds for the displayed balance to decrease by the expected amount. A timeout or an unexpected balance change stops the sequence without a retry. The displayed balance is only a signal. Avoid concurrent spending and verify uncertain results on the site. Sequence timing remains independent of the countdown in **Toys**.
