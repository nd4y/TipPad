# TipPad

[Русский](README.ru.md) · [Controls and safety](docs/en/guide.md) · [Development](docs/en/development-standard.md)

TipPad lets you send Chaturbate tips with one hand on an Xbox or PlayStation controller. Use the D-pad on the left or the face buttons on the right. Practice offline, then set a confirmation threshold and four sequences for each room in Violentmonkey.

![Series and totals in the Russian practice interface](docs/images/series.png)

## Try it without spending

1. Save [demo.html](demo.html) and [TipPad.user.js](TipPad.user.js) in the same folder. Open the HTML file in a desktop browser. The demo has no payment controls.
2. Connect one compatible controller. TipPad ignores Keychron receivers and unsupported devices. Focus the page, press a button and release it. Check the labels in **Авто** (Auto). Select **Xbox** or **PlayStation** if needed.
3. In **ТЕСТ** (Practice), tap ↓, A or × to preview 2 tokens. Try each hand separately.
4. Click and hold either stick (LS/RS or L3/R3) for 0.8 seconds. Release it and tap ↓, A or ×. The first sequence simulates three tips of 2. Tap LB/RB or L1/R1 to pause or resume. Another button stops the sequence.

## Install and configure

[Install Stable](https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js) (default) with [Violentmonkey](https://violentmonkey.github.io/). For early testing, choose [Beta](https://raw.githubusercontent.com/nd4y/TipPad/develop/TipPad.user.js). Keep one copy enabled. Violentmonkey checks the selected channel when automatic updates are on. For an older installation, open the desired link once and confirm replacement. See [switching channels](docs/en/guide.md#updates).

Reload the room. The interface is in Russian. Open **Профили** (Profiles), select **demo_room**, choose **Создать копию** (Duplicate), check the room name, edit the amounts and select **Сохранить** (Save). The example template cannot send tips.

**ТЕСТ** is practice mode. **Включить отправку** enables real token spending after confirmation. The default direct limit is 15 tokens per action, including an entire sequence. Set it to 0 to confirm every action. There is no session spending cap. Outside fullscreen, press Esc to turn off live sending. Check the [guide](docs/en/guide.md) before enabling payments.

## Adjust the floating panel

**Double-click either stick** (LS or RS, L3 or R3) to collapse or expand the visible panel, even without a room profile. Press and release the same stick twice. Holding it for 0.8 seconds switches between single tips and sequences.

Drag the dotted header to move the panel, or focus the header and use the arrow keys. Select the sliders button **Вид панели** (Panel appearance) to [choose a corner, scale and idle opacity](docs/en/guide.md#floating-panel).

The panel is hidden by default when the player goes fullscreen. To keep it visible, turn on **Показывать в полноэкранном плеере** (Show in fullscreen player) under **Вид панели**.

**In TipPad 1.7.0 live sending can stay on even when the panel is hidden.** Enable it in the room before going fullscreen. Entering or leaving fullscreen keeps your sending mode and stops the current sequence. With the panel hidden, a short prompt shows the mode, amount and any confirmation request. To turn off live sending, double-click the same stick. The browser may intercept Esc. See [fullscreen controls](docs/en/guide.md#fullscreen-player).

**Мини** (Compact) keeps the current sending mode. The minus button collapses the panel to a small, movable TipPad button. Press **+** to expand it. If you drag the panel, open **Вид панели** or collapse the panel, live sending turns off and stays off until you enable it again.

## Transfer settings

In the full panel, select **Импорт / экспорт** (Import / export). Before importing, choose **Экспорт YAML** to back up all saved profiles, the controller layout and panel settings to a local file. Keep it private. It contains room names and amounts.

To [import settings](docs/en/guide.md#transfer-settings), choose **Выбрать YAML**, review the changes and approve any profile replacements before selecting **Импортировать**. Live sending stays off. Check **ТЕСТ** and the amounts, then reload other room tabs.

## Project status

TipPad is experimental. It targets desktop Chromium browsers with Violentmonkey and the site's split chat layout. A changed layout can prevent sending. There is no packaged release.

Target controllers include Xbox (including Elite Series 2), DualShock 4, DualSense and DualSense Edge. The browser must report `mapping="standard"` and at least 16 buttons. If it reports multiple compatible controllers, TipPad blocks sending. Offline tests use a simulated controller and form. Physical devices remain unverified. See the [button map](docs/en/guide.md) before using a new controller.

Profiles stay in userscript storage. TipPad uses the site's own form and does not ask for credentials. To report a problem, open a GitHub issue with synthetic values and the browser and script versions. Keep personal room names, balances and session data out of reports.

No license has been granted for the application code. The bundled development toolkit has its [own license](.standards/LICENSE).
