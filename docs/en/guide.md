# Using TipPad

[Русский](../ru/guide.md) · [Quick start](../../README.md)

## Updates

[Stable](https://raw.githubusercontent.com/nd4y/TipPad/main/TipPad.user.js) is the default and follows `main`. [Beta](https://raw.githubusercontent.com/nd4y/TipPad/develop/TipPad.user.js) follows `develop` and may contain experimental changes. Violentmonkey periodically checks GitHub for a newer version on that channel. Keep automatic checks enabled globally and for TipPad. Clear custom update and download URLs in the extension if they override the script's addresses.

1. Stop any sequence and press Esc in all room tabs. In the full panel, **Обновления** (Updates) shows the running version and channel. The offline demo has no update controls.
2. Open the link to the other channel there or use a link above. Confirm replacement in Violentmonkey, including when returning to an older Stable. A normal update check only installs newer versions.
3. Keep the existing script installed so the same profile and button settings remain available. Reload all room tabs and check **ТЕСТ**, the version, the recipient and the amounts. To check for new versions now, use the update command in Violentmonkey.

## Check the controller in practice mode

Connect one compatible controller. The browser must report `mapping="standard"` and at least 16 buttons for it. TipPad ignores Keychron and other unsupported devices. You can leave a Keychron Link receiver plugged in even if the browser lists it as a joystick.

If the browser reports two compatible controllers, sending stays disabled. Disconnect the extra controller, then press and release a button on the remaining one in **ТЕСТ** (Practice). Check the room profile if the panel shows no tip amounts.

TipPad targets Xbox controllers including Elite Series 2, DualShock 4, DualSense and DualSense Edge. Physical devices remain unverified. Check any paddle remapping in **ТЕСТ**. TipPad does not rely on separate paddle or touchpad inputs.

**Авто** uses the name or ID reported by the browser. If detection fails, the panel shows both sets of labels. Select **Xbox** or **PlayStation** to change the button names and prompts. The buttons keep their original functions. Violentmonkey saves this preference for the script. Changing it stops the current sequence and switches off live sending.

| Action                | Xbox       | PlayStation |
| --------------------- | ---------- | ----------- |
| Down, right, left, up | A, B, X, Y | ×, ○, □, △  |
| Shoulder buttons      | LB, RB     | L1, R1      |
| Triggers              | LT, RT     | L2, R2      |
| Stick clicks          | LS, RS     | L3, R3      |

## Floating panel

![Panel settings with 100% scale, 60% idle opacity and the top right corner selected](../images/appearance.png)

Drag the dotted header to move the panel. To move it with the keyboard, press Tab until the header has focus, then use the arrow keys.

1. Select the sliders button **Вид панели** (Panel appearance).
2. Choose one of the four corners or leave the panel in place. Adjust the scale (70-130%) and idle opacity (20-100%). The panel becomes fully opaque when you hover over it, focus a control inside it or see a confirmation prompt.
3. Turn on **Показывать в полноэкранном плеере** (Show in fullscreen player) to keep the panel visible over the video. Turn it off to hide the panel in fullscreen. It is off by default.
4. Select **Сбросить** (Reset) to restore the default panel settings. Select **Готово** (Done) to close the settings.

**Мини** (Compact) switches to a smaller layout and keeps the current sending mode. Select **Все** (All) to restore the full layout. Press the minus button to collapse the panel to a small, movable TipPad button. Press **+** to expand it.

When the panel is visible, you can collapse or expand it with either hand. **Press and release the same stick twice** (LS or RS on Xbox, L3 or R3 on PlayStation). Each press lasts 30-300 ms. Wait 50-450 ms between the first release and the second press. Leave all other buttons released. You can use either stick to expand the panel, even if you used the other one to collapse it.

The double-click works without a room profile. It is disabled while you edit, while a dialog is open or while a sequence is active. Holding a stick for 0.8 seconds still switches between **Одиночные** (Single tips) and **Серии** (Sequences).

**Live sending turns off if you drag the panel, open its appearance settings or collapse it.** It stays off when you close the settings or expand the panel. To enable it again, select **Включить отправку** and confirm.

Violentmonkey remembers the position, scale, idle opacity, fullscreen visibility and whether the panel is compact or collapsed. These settings apply to all rooms. The offline demo keeps them until you reload the page.

## Fullscreen player

**You can still spend tokens while the panel is hidden.** In TipPad 1.7.0, live sending stays on when you enter or leave fullscreen, even if the browser expands just the video. Switching from **ТЕСТ** to **ТОКЕНЫ** still requires your confirmation.

1. In the normal room view, choose whether to show the panel under **Вид панели**. Check the recipient, amounts and threshold. If you want to spend tokens, select **Включить отправку**, confirm and check for **ТОКЕНЫ**. Otherwise stay in **ТЕСТ**.
2. Release all controller buttons. Use the player's fullscreen button. F11 changes the browser window. When the panel is hidden, a short prompt shows the mode, amount and any required confirmation. A native video player may capture clicks. Exit fullscreen to change settings.
3. **To turn off live sending with the panel hidden, press and release the same stick twice.** This also works while a confirmation is pending. The panel settings stay unchanged. The browser may use Esc just to exit fullscreen. Check for **ТЕСТ** before assuming sending is off.

Entering or leaving fullscreen stops the current sequence and cancels a pending confirmation. Holding a button across the switch does not complete a tip. Release all buttons and press again.

If the switch interrupts form entry or a balance check, TipPad turns off live sending. If the outcome is unclear, check the form and your balance on the site before trying again. TipPad never retries automatically.

Keep the room tab focused and the same controller connected. TipPad must still be able to verify the recipient and use the site's tip form. If the player hides required controls, exit fullscreen and check the room and mode.

## Choose a room profile

The script starts in practice mode and checks the visible room name against the URL. If either is missing, the panel may stay hidden. Open the standard split chat layout. In a new room select **Профили** and duplicate the sample profile. Check the recipient and edit the threshold. Set a slot to 0 to disable it. A threshold of 0 requires confirmation for every nonzero action.

Violentmonkey stores room names, amounts, labels, thresholds and patterns with this script. Deleting a profile removes its entry from script storage. The practice template is reserved. Demo edits only last until you reload the local page.

## Transfer settings

![Preview of a local YAML file with a practice profile](../images/transfer.png)

In the full panel, select **Импорт / экспорт** (Import / export) to open **Перенос настроек** (Transfer settings). The file contains room names and amounts. Keep it private and use only synthetic data in bug reports. The file cannot enable live sending.

The YAML field `panel.fullscreen` stores fullscreen visibility. When importing an older file without this field, TipPad keeps the current setting.

1. **Back up your current settings before importing.** Select **Экспорт YAML** (Export YAML) to download a local file with all saved room profiles, amounts, confirmation thresholds, intervals and sequences, plus the controller layout and panel appearance.
2. Select **Выбрать YAML** (Choose YAML). Choose a UTF-8 `.yaml` or `.yml` file up to 1 MiB. If you edit a copy, follow the exported format. TipPad supports a subset of YAML with fields and block lists indented by two spaces per level. Tags and aliases are unsupported.
3. Review the preview. If the file changes a profile for an existing room, check the box to allow replacement only after verifying the changes.
4. Select **Импортировать** (Import). TipPad adds new profiles, replaces approved profiles and updates only the settings included in the file. Other rooms keep their profiles.
5. Check **ТЕСТ**, the recipient, amounts and thresholds. Reload other open room tabs so they use the new settings. In the offline demo, imported settings last until you reload the page.

## Send one tip

Use one side at a time. For the last two rows, hold the shoulder button or fully press the trigger before tapping a direction or face button. Release all controls between actions.

| Hold           | ↓ / A / × | → / B / ○ | ← / X / □ | ↑ / Y / △ |
| -------------- | --------: | --------: | --------: | --------: |
| None           |         2 |         5 |        20 |        25 |
| LB/RB or L1/R1 |         3 |         6 |         9 |        12 |
| LT/RT or L2/R2 |        10 |        30 |        40 |        60 |

Try both sides in practice first. **Проверка формы** opens the site form for inspection without entering an amount. Close it manually. To spend tokens, select **Включить отправку** and review the room and limit. **ТОКЕНЫ** indicates live mode. A click on Send Tip is an attempt. Check your account for the result.

## Confirm or cancel

Amounts up to and including the limit execute on release. Above the limit, wait for the prompt. Tap one shoulder button (LB/RB or L1/R1) for 40-400 ms, release for 65-900 ms and hold the same button for one second. Complete the gesture within seven seconds. For a sequence, release within two seconds after confirmation.

Switching tabs, losing focus or disconnecting the controller turns off live sending. Esc does the same when TipPad receives the key. See [Floating panel](#floating-panel) for the effects of moving, resizing and collapsing the panel.

## Program a sequence

![Sequence editor with a 17-token total](../images/editor.png)

Choose **Серии** or press either stick (LS/RS or L3/R3) for 0.8 seconds and release. Click a row to edit it. To run it, tap the corresponding direction or face button. For example, `2@1;5@2;10` sends 2, waits one second, sends 5, waits two seconds and sends 10. An amount without an explicit delay uses the common interval. The last delay only applies if another cycle follows.

The maximum is 100 sends per run. Amounts are integers from 1 to 999999. Intervals are whole seconds from 1 to 3600. The site may impose additional limits. The threshold applies to the sum of all cycles. Confirm the complete cost and verify that the balance is visible. The preview adds up the delays. Actual time includes processing.

Tap a shoulder button (LB/RB or L1/R1) between steps to pause and again to continue. During form preparation this cancels the run. A submitted step still needs a balance check. Any other gamepad button, **Стоп** or Esc (if TipPad receives it) stops the run. Stopping cannot undo an attempted payment.

TipPad requires the form to close and the displayed balance to decrease by the expected amount within five seconds. Any discrepancy stops the sequence without a retry. The displayed balance is only a signal. Avoid concurrent spending and verify uncertain results on the site. Timing does not track other services or device reactions.
