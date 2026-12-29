# Learning Zone

## Run locally

This app uses browser-native JavaScript modules. Start the included static server from the repository root:

```powershell
node scripts/serve.mjs
```

Then open <http://127.0.0.1:5173>. Press Ctrl+C in the terminal to stop the server. No package install is required.

## Project layout

- `index.html` contains the page shell and app entry point.
- `src/app.js` coordinates navigation, lesson flow, progress, and rendering.
- `src/styles.css` contains the shared styles and course themes.
- `src/data/course-catalog.js` registers courses and their stable localStorage keys.
- `src/data/courses/` has one file per course and one module per lesson section.
- `src/data/goals.js` holds goal project content separately from course lesson data.

Lesson modules export the same lesson objects used by the app. Keep their order in the course module stable so existing lesson indexes and saved progress continue to line up.
