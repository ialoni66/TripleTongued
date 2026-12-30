# TripleTongued

A phrase flashcard app for learning how to say the same thing in several languages at once.

The published version still shows the earlier name, "Languages".

## Who it's for

A personal app for an English speaker learning Arabic (Levantine), Russian, Spanish, Polish and Japanese. The list of languages can be changed in Settings.

## Main features

- One flashcard per phrase that flips through each language
- English match under each word, and pronunciation in English letters
- Translations filled in by Gemini, with notes on when to say them
- Phrases can be typed in any language, and every card can be edited
- Backup to a file and restore from it
- A widget for the Scriptable app on iPhone that rotates through your phrases, with rotation settings

## How to open or install it

Open [my-languages.expo.app](https://my-languages.expo.app) in Safari on an iPhone, tap **Share**, then **Add to Home Screen**.

For the widget, install the free Scriptable app, copy the widget script from the app's Settings into a new script named `Languages`, then add a Scriptable widget.

## Data and outside services

- Phrases and settings are stored on the device. Make backups: removing the app can erase them.
- **Gemini (Google)** receives the phrases you ask it to translate. You add your own API key in Settings. The key stays on the device and is not included in backups.
- **Expo Hosting** serves the web app.

Translations are machine-made and may be wrong or miss everyday slang.

## Running it on a computer

```
npm install
npm run web
```

## Status and what's next

- The latest Lock Screen widget layout has been checked only in a computer preview, not on the iPhone.
- Ideas: an app logo and audio playback.
