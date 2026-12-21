# TipPad

[Русский](README.ru.md) · [Controls and safety](docs/en/guide.md) · [Development](docs/en/development-standard.md)

TipPad lets you send Chaturbate tips with one hand on an Xbox or PlayStation controller. Use the D-pad on the left or the face buttons on the right. Practice offline, then set a confirmation threshold and four sequences for each room in Violentmonkey.

![Sequences and token totals in practice mode](docs/images/series-en.png)

**TipPad starts in English.** To switch to Russian, open **Panel settings** using the sliders in the header and select **Language** → **Русский**. Violentmonkey saves the choice for all rooms. Changing the language leaves live sending off.

## Try it without spending

1. Save [demo.html](demo.html) and [TipPad.user.js](TipPad.user.js) in the same folder. Open the HTML file in a desktop browser. The demo has no payment controls.
2. Connect one compatible controller. TipPad ignores Keychron receivers and unsupported devices. Focus the page, press a button and release it. Check the labels in **Auto**. Select **Xbox** or **PlayStation** if needed.
3. In **TEST**, tap ↓, A or × to preview 2 tokens. Try each hand separately.
4. Click and hold either stick (LS/RS or L3/R3) for 0.8 seconds. Release it and tap ↓, A or ×. The first sequence simulates three tips of 2. Tap LB/RB or L1/R1 to pause or resume. Another button stops the sequence.

## Install and configure

[Install Stable](https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js) (default) with [Violentmonkey](https://violentmonkey.github.io/). For early testing, choose [Beta](https://raw.githubusercontent.com/nd4y/TipPad/develop/TipPad.user.js). Keep one copy enabled. Violentmonkey checks the selected channel when automatic updates are on. For an older installation, open the desired link once and confirm replacement. See [switching channels](docs/en/guide.md#updates).

**TipPad 1.12.0 can [set up a room profile automatically](docs/en/guide.md#automatic-room-profiles).** Open a room with VibeMate and leave its widget closed. When the room's menu loads, look for **Auto profile · VibeMate** above the buttons. Check the assignments in **Profiles** and try them in **TEST**. The automatic profile requires confirmation for every tip. Setup leaves live sending off.

TipPad keeps the 64 most recent VibeMate menus locally. If you see **Saved menu**, verify the amounts against the room. Manually saved and imported profiles take priority, as do profiles with saved sequences. If automatic assignments change, TipPad returns to **TEST**.

If no menu is available, open **Profiles**, select **demo_room**, choose **Copy profile**, check the room name, edit the amounts and select **Save**. The example template cannot send tips. You can also [create a profile from the room menu](docs/en/guide.md#toys).

**TipPad sends tips only through public room chat.** It enters the [Chaturbate command](https://support.chaturbate.com/hc/en-us/articles/360033068272-How-do-I-send-tokens-to-broadcasters) `/tip N`, where `N` is the number of tokens, and clicks the site's chat send button once. It never falls back to the tip form or retries a command. If the result is unclear, check your balance before doing anything else.

1. Stay in **TEST** to practice without spending. Open public chat, leave the message box empty and select **Check chat**. This check types and sends nothing.
2. To spend tokens, select **Enable live tips**. In TipPad, check the recipient, confirmation threshold and session limit. Select **Enable** and look for **LIVE**, or select **Cancel** to stay in **TEST**.
3. When you copy the sample, its threshold of 15 tokens applies to a single tip or the entire sequence. Set the room threshold to 0 to confirm every action. Outside fullscreen, press Esc to turn off live sending. Read the [chat instructions](docs/en/guide.md#check-chat-and-enable-live-tips) before enabling payments.

## Toys

Open [**Toys**](docs/en/guide.md#toys) to compare token costs per minute, even without a room profile. TipPad can also read recognizable public chat notices and broadcaster messages locally or use a menu you paste. These options work without VibeMate.

Select **Preview profile** to review up to 12 single-tip amounts. Saving replaces all 12 assignments and keeps the room's threshold and sequences. This makes the profile manual. A new profile created here requires confirmation for every action and starts with no sequences. The menu and countdown cannot confirm a payment or a device response.

## Session controls

Open **Session** to [set a token limit across all rooms](docs/en/guide.md#session-limit). The default session limit is **0** (unlimited). TipPad still adds up the amounts of all attempted tips until you confirm **New session**. Check your account for actual charges.

In **Session**, choose the vibration strength and events. Vibration is off by default. Open **Controllers** to check which controller TipPad selected, see button presses and test vibration.

Keep all rooms on the same host in the same browser profile. Only one of those tabs can send at a time. After switching tabs, enable sending again manually. Without Web Locks, the browser can only run **TEST**.

## Adjust the floating panel

**Double-click either stick** (LS or RS, L3 or R3) to collapse or expand the visible panel, even without a room profile. Press and release the same stick twice. Holding it for 0.8 seconds switches between single tips and sequences.

Drag the dotted header to move the panel, or focus the header and use the arrow keys. Open **Panel settings** using the sliders in the header to [choose a corner, scale and idle opacity](docs/en/guide.md#floating-panel).

The panel is hidden by default when the player goes fullscreen. To keep it visible, turn on **Show in fullscreen player** under **Panel settings**.

**Live sending can stay on even when the panel is hidden.** Enable it before going fullscreen or directly in the player if the TipPad panel is visible. In fullscreen with a visible panel, **Alt+Y** opens the confirmation in **TEST** or turns off sending in **LIVE**. Entering or leaving fullscreen keeps your sending mode and stops the current sequence. With the panel hidden, a short prompt shows the mode, amount and any confirmation request. To turn off live sending, double-click the same stick. The browser may intercept Esc. See [fullscreen controls](docs/en/guide.md#fullscreen-player).

**Mini** keeps the current sending mode. The minus button collapses the panel to a small, movable TipPad button. Press **+** to expand it. If you drag the panel, open **Panel settings** or collapse the panel, live sending turns off and stays off until you enable it again.

## Transfer settings

In the full panel, select **Import / export**. Before importing, choose **Export YAML** to back up all saved profiles, the interface language, controller layout, panel settings, session limit and vibration preferences to a local file. Keep it private. It contains room names and amounts. The export includes available automatic profiles as ordinary assignments. After import, these assignments take priority over new menus. The file excludes menu history, device status, the session total and the tab lock.

To [import settings](docs/en/guide.md#transfer-settings), click **Choose YAML** and review the changes. If prompted, approve profile replacements or changes that raise or remove the session limit. Select **Import**. Live sending stays off. Check the practice mode indicator and the amounts, then reload other room tabs.

## Project status

TipPad is experimental. It targets desktop Chromium browsers with Violentmonkey and the site's split chat layout. A changed layout can prevent sending. There is no packaged release.

Target controllers include Xbox (including Elite Series 2), DualShock 4, DualSense and DualSense Edge. The browser must report `mapping="standard"` and at least 16 buttons. If it reports multiple compatible controllers, TipPad blocks sending. Offline tests simulate the controller and chat. Physical controllers and live tip delivery remain unverified. See the [button map](docs/en/guide.md) before using a new controller.

Profiles stay in userscript storage. TipPad uses the room's public chat and does not ask for credentials. To report a problem, open a GitHub issue with synthetic values and the browser and script versions. Keep personal room names, balances and session data out of reports.

No license has been granted for the application code. The bundled development toolkit has its [own license](.standards/LICENSE).
