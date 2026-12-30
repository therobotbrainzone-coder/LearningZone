# Learning Zone

## Run locally

This app uses browser-native JavaScript modules, so open it through a local server. From the repository root in PowerShell, run:

```powershell
.\scripts\serve.ps1
```

Then open <http://127.0.0.1:5173>. Press Ctrl+C in the terminal to stop the server. This option uses PowerShell and does not require Node or a package install. If Node.js is available, `node scripts/serve.mjs` works too.

## Project layout

- `index.html` contains the page shell and app entry point.
- `src/app.js` wires the app together and coordinates course and lesson navigation.
- `src/styles.css` contains the shared styles and course themes.
- `src/data/course-catalog.js` registers courses and their stable localStorage keys.
- `src/data/courses/` has one file per course and one module per lesson section.
- `src/data/goals.js` holds goal project content separately from course lesson data.
- `src/data/review-questions.js` holds the mastery and practice question banks.
- `src/core/progress.js` reads and writes the existing localStorage progress records.
- `src/core/x86-simulator.js` parses and runs the course's x86-64 assembly programs. It is a teaching subset with 64-bit registers, 64-bit BigInt arithmetic and flags, and an 8-byte-slot stack; it is not a full x86-64 CPU emulator.
- `src/ui/review.js` renders mastery and practice flows.

Lesson modules export the same lesson objects used by the app. Keep their order in the course module stable so existing lesson indexes and saved progress continue to line up.
