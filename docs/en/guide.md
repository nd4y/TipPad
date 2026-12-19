# Using TipPad

[Русский](../ru/guide.md) · [Quick start](../../README.md)

## Choose a room profile

The script starts in practice mode and checks the visible room name against the URL. If either is missing, the panel may stay hidden. Open the standard split chat layout. In a new room select **Профили** and duplicate the sample profile. Check the recipient and edit the threshold. Set a slot to 0 to disable it. A threshold of 0 requires confirmation for every nonzero action.

Violentmonkey stores room names, amounts, labels, thresholds and patterns with this script. Deleting a profile removes its entry from script storage. The practice template is reserved. Demo edits only last until you reload the local page.

## Send one tip

Use one side at a time. For the last two rows, hold the shoulder button or fully press the trigger before tapping a direction or face button. Release all controls between actions.

| Hold     | Down / A | Right / B | Left / X | Up / Y |
| -------- | -------: | --------: | -------: | -----: |
| None     |        2 |         5 |       20 |     25 |
| LB or RB |        3 |         6 |        9 |     12 |
| LT or RT |       10 |        30 |       40 |     60 |

Try both sides in practice first. Check any paddle remapping. **Проверка формы** opens the site form for inspection without entering an amount. Close it manually. To spend tokens, select **Включить отправку** and review the room and limit. **ТОКЕНЫ** indicates live mode. A click on Send Tip is an attempt. Check your account for the result.

## Confirm or cancel

Amounts up to and including the limit execute on release. Above the limit, wait for the prompt, tap LB or RB for 40-400 ms, release for 65-900 ms and hold the same button for a second. Complete the gesture within seven seconds. For a series, release within two seconds after confirmation. Esc, switching tabs or losing the controller disarms the panel. **Мини** changes the panel size and keeps the mode. The minus button disarms and collapses it.

## Program a sequence

![Sequence editor with a 17-token total](../images/editor.png)

Choose **Серии**. Click a row to edit it. To run it, tap the corresponding direction or face button. For example, `2@1;5@2;10` sends 2, waits one second, sends 5, waits two seconds and sends 10. An amount without an explicit delay uses the common interval. The last delay only applies if another cycle follows.

The maximum is 100 sends per run. Amounts are integers from 1 to 999999. Intervals are whole seconds from 1 to 3600. The site may impose additional limits. The threshold applies to the sum of all cycles. Confirm the complete cost and verify that the balance is visible. The preview adds up the delays. Actual time includes processing.

Tap LB or RB between steps to pause and again to continue. During form preparation this cancels the run. A submitted step still needs a balance check. Any other gamepad button, **Стоп** or Esc stops the run. Stopping cannot undo an attempted payment.

TipPad requires the form to close and the displayed balance to decrease by the expected amount within five seconds. Any discrepancy stops the sequence without a retry. The displayed balance is only a signal. Avoid concurrent spending and verify uncertain results on the site. Timing does not track other services or device reactions.
