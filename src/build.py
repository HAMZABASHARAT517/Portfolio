"""Builds the site's pages.

Each file in src/pages starts with a few "key: value" lines, then its content.
This script wraps the content in the shared header and footer and writes the
finished page to the top folder. Needs: pip install markdown
"""
import hashlib
import html
import re
from pathlib import Path

SRC = Path(__file__).parent / "pages"
OUT = Path(__file__).parent.parent
NAV = [("products.html", "Products"), ("approval.html", "Approval"), ("industries.html", "Industries"), ("tools.html", "Tools"), ("growth.html", "Growth"),
       ("guide.html", "Guide"), ("about.html", "About"), ("contact.html", "Contact")]
URL = "https://hamzabasharat517.github.io/Portfolio/"

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="description" content="{description}">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:image" content="{url}images/profile.jpg">
<meta property="og:url" content="{url}{file}">
<meta name="theme-color" content="#232c78">
<link rel="icon" href="images/icon.svg" type="image/svg+xml">
<link rel="preload" href="fonts/fira-ExtraBold.woff" as="font" type="font/woff" crossorigin>
<link rel="stylesheet" href="css/style.css">
{extra}</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="wrap top"><a href="index.html">Hamza Basharat</a><nav aria-label="Main">{nav}</nav></header>
<main id="main">
{body}
</main>
<footer class="blue"><div class="wrap"><nav aria-label="Links"><a href="mailto:ch7777467@gmail.com">ch7777467@gmail.com</a><a href="https://www.linkedin.com/in/hamza-302yu">LinkedIn</a><a href="https://github.com/HAMZABASHARAT517">GitHub</a><a href="resume.pdf">Resume</a></nav><span>Spark Weld Trading Company, Jeddah</span></div></footer>
{scripts}</body>
</html>
"""

PERSON = """<script type="application/ld+json">{"@context":"https://schema.org","@type":"Person","name":"Hamza Basharat","jobTitle":"Business Development Specialist","worksFor":{"@type":"Organization","name":"Spark Weld Trading Company"},"address":{"@type":"PostalAddress","addressLocality":"Jeddah","addressCountry":"SA"},"url":"https://hamzabasharat517.github.io/Portfolio/","sameAs":["https://www.linkedin.com/in/hamza-302yu","https://github.com/HAMZABASHARAT517"],"knowsAbout":["Welding consumables","Welding equipment","Plasma cutting","Key account management","Sales analytics"],"knowsLanguage":["en","ur","ar"]}</script>
"""


def stamp(match):
    """Add a short hash to css and js links, so browsers load a changed file at once."""
    path = match.group(1)
    return f'"{path}?v={hashlib.sha1((OUT / path).read_bytes()).hexdigest()[:8]}"'


def split(text):
    """Return the settings at the top of a page file, and the rest of it."""
    if text.startswith("<!--"):
        head, body = text[4:].split("-->", 1)
    else:
        head, body = text.split("\n\n", 1)
    return dict(re.findall(r"^(\w+):[ \t]*(.*)$", head, re.M)), body.strip()


def build(path):
    meta, body = split(path.read_text(encoding="utf-8"))
    if path.suffix == ".md":
        import markdown
        body = f'<article class="band wrap prose">\n{markdown.markdown(body, extensions=["tables"])}\n</article>'
    file = path.with_suffix(".html").name
    nav = "".join(
        f'<a href="{href}"{" aria-current=page" if href == file else ""}>{name}</a>' for href, name in NAV)
    # A name ending in ! is a classic script, the others are modules.
    scripts = "".join(
        f'<script src="js/{s.rstrip("!")}.js" {"defer" if s.endswith("!") else "type=module"}></script>\n'
        for s in meta.get("scripts", "").split())
    extra = PERSON if file == "index.html" else ""
    if file == "404.html":  # served at any depth, so its links need a fixed base
        extra = '<base href="/Portfolio/">\n'
    page = PAGE.format(title=html.escape(meta["title"]), description=html.escape(meta["description"]),
                       url=URL, file=file, nav=nav, body=body, scripts=scripts, extra=extra)
    if file == "404.html":
        page = page.replace(extra, "", 1).replace('<meta charset="utf-8">', '<meta charset="utf-8">\n' + extra.strip(), 1)
    page = re.sub(r'"((?:css|js)/[\w.]+)"', stamp, page)
    (OUT / file).write_text(page, encoding="utf-8")
    print("wrote", file)


# Old addresses that people may have saved.
MOVED = {"work.html": "tools.html"}

if __name__ == "__main__":
    for source in sorted(SRC.iterdir()):
        build(source)
    for old, new in MOVED.items():
        (OUT / old).write_text(f'<!DOCTYPE html><meta charset="utf-8"><title>Moved</title>'
                               f'<meta http-equiv="refresh" content="0;url={new}"><a href="{new}">This page has moved</a>\n')
