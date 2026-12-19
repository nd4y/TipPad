# TipPad

[Русский](README.ru.md) · [Controls and safety](docs/en/guide.md) · [Development](docs/en/development-standard.md)

TipPad is a Violentmonkey userscript for one-handed control of Chaturbate tips. Use the D-pad with your left hand or the face buttons with your right. Practice offline, then set a separate confirmation threshold and four sequences for each room.

![Series and totals in the Russian practice interface](docs/images/series.png)

## Try it without spending

1. Save [demo.html](demo.html) and [TipPad.user.js](TipPad.user.js) in the same folder. Open the HTML file in a desktop browser. The demo has no payment controls.
2. Connect one standard-mapped controller. Focus the page, press a button, release it and wait a moment. Tap Down or A to preview 2 tokens.
3. Hold either stick down for 0.8 seconds, release it and tap Down or A. The first sequence simulates three tips of 2. Use LB or RB to pause or resume. Press another button to stop.

## Install and configure

Import the userscript into [Violentmonkey](https://violentmonkey.github.io/), then reload the room. Disable conflicting copies first. The interface is in Russian. Open **Профили** (Profiles), select **demo_room**, choose **Создать копию** (Duplicate), check the room name, edit the amounts and select **Сохранить** (Save). The example template cannot send tips.

**ТЕСТ** is practice mode. **Включить отправку** enables real token spending after confirmation. The default direct limit is 15 tokens per action, including an entire sequence. Set it to 0 to confirm every action. There is no session spending cap. Press Esc to disarm. Check the [guide](docs/en/guide.md) before enabling payments.

## Project status

Experimental source version 1.1.1. No packaged release or site compatibility guarantee. Targets desktop Chromium browsers with Violentmonkey, the standard Gamepad API and the site's split chat layout. Offline tests use a simulated controller and a local form. A changed site layout can prevent sending.

Profiles stay in userscript storage. TipPad uses the site's own form and does not ask for credentials. To report a problem, open a GitHub issue with synthetic values and the browser and script versions. Keep personal room names, balances and session data out of reports.

No license has been granted for the application code. The bundled development toolkit has its [own license](.standards/LICENSE).
