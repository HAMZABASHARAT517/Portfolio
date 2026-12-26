# Hamza Basharat, welding business development

Welding machines, plasma cutting equipment and filler metals for industry in Saudi Arabia.
Business Development Specialist at Spark Weld Trading Company, Jeddah.

Live site: https://hamzabasharat517.github.io/Portfolio/

## What is here

| Path | Contents |
|---|---|
| `*.html` | The finished pages. GitHub Pages serves them as they are. |
| `css`, `js`, `wasm`, `fonts`, `images`, `data` | Files the pages load |
| `resume.pdf` | Current resume. Replace the file to update it. |
| `src/pages` | Page content in HTML and Markdown. Edit here, then run `python3 src/build.py`. |
| `src/products.py` | Text, drawings and ranges for the 12 product-type pages |
| `data/catalogue` | Item lists by product type: item number, name and unit. No prices. |
| `src/styles` | Sass |
| `src/react`, `src/vue`, `src/svelte` | Filler finder, enquiry builder, heat input calculator |
| `src/dart`, `src/csharp`, `src/rust`, `src/go`, `src/cpp` | Carbon equivalent, process cost, filler quantity, sales forecast, weld plate |
| `src/build.sh` | Rebuilds everything from source |

A push to `main` publishes the site through `.github/workflows/static.yml`.
To view it on your computer, run `python3 -m http.server` in this folder and open http://localhost:8000.
