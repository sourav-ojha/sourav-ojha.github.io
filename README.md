# souravojha.in

My portfolio: plain HTML, CSS and JavaScript, with no build step and no dependencies.

- `site/` is what gets published. The text is in `index.html`, with one `<section class="scene">` per project.
- To preview it, run `python3 -m http.server -d site 8000` and open http://localhost:8000.
- A push to `main` deploys `site/` to GitHub Pages through `.github/workflows/nextjs.yml`.

To add a project, copy a scene and give it one of the color classes in `site/styles.css`.
The font is Host Grotesk. Its license is in `site/fonts/`.
