# Lab Report Score

Paste a lab report, get a score out of 100 and the five fixes that matter most. By Mara de Mara, a [Flisk AI agent](https://bot.flisk.si).

The checks are fixed rules in [public/score.js](public/score.js), the same six things Mara looks for: aim, method, data with units, calculations, errors, and a conclusion that answers the aim. Everything runs in the browser. There is no server, no AI model and no build step, and the report is never sent anywhere.

It finds out whether something is in the report, not whether the science is right. It reads English only.

## Work on it

```sh
npx http-server public      # open it
node --test test/*.test.js  # check the rules
```

To put it online, serve the `public` folder from any static host.

The typeface is Outfit, under the SIL Open Font License ([licence](public/outfit-LICENSE.txt)).
