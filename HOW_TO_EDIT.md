# How to edit this website

Everything you'd normally want to change is in one folder: `src/content/`. You never need to touch the other code.

| I want to change... | Open this file |
| --- | --- |
| My name, the line under it, my links | `src/content/site.js` |
| The fish | `src/content/koi.js` |
| The About page | `src/content/about.js` |
| My writing | the folder `src/content/writing/` |
| The heading and intro on the Writing page | `src/content/writingPage.js` |
| My projects | `src/content/projects.js` |
| My design work | `src/content/design.js` |

## The routine, every time

**1. Start the site on your computer.** Open this project's folder in a terminal and run:

```
npm run dev
```

Then open http://localhost:5173 in your browser. This copy is private; only you can see it.

**2. Edit a file and save it.** The page in your browser updates by itself.

**3. Check it still builds.** Press `Ctrl + C` to stop the site, then run:

```
npm run build
```

If it says `built in ...`, you're good. If it shows an error, it also names the file and line to look at.

**4. Put it online.** Run these one at a time. The words in quotes are a note to yourself about what changed:

```
git add -A
git commit -m "Add a new project"
git push
```

`add` picks up your changes, `commit` saves them as a snapshot, and `push` sends them to GitHub. Vercel notices and updates https://eesha-portfolio-ebon.vercel.app by itself, usually within a minute or two.

GitHub is public, so don't put anything private in this folder, even in a file the site doesn't show.

## Three rules for the `.js` files

- **Text goes inside quotes.** If your text has an apostrophe, use double quotes around it: `"I'm Eesha"`.
- **Every line in a list ends with a comma.**
- **Copy an existing line and change it.** That's safer than typing a new one.

## Add a fish

Open `src/content/koi.js`. One line is one fish. Paste a new line above the final `];`.

A fish that's just for decoration:

```js
  { pattern: 'tancho', size: 0.8 },
```

A fish people can click, which gets a label:

```js
  { label: 'My favourite', goesTo: '/writing/notes-from-3am', pattern: 'ogon', size: 1.0 },
```

- `pattern` is the colouring:
  - `kohaku`: white with red patches
  - `tancho`: white with one red spot on its head
  - `yamabuki`: gold
  - `showa`: black, red and white
  - `ogon`: silver
- `size`: 1 is normal, 0.7 is small, 1.2 is big.
- `goesTo` must be a page that already exists, and each clickable fish needs a different one.
- Clickable fish also appear in the menu at the bottom. Four or five is plenty, or phones get crowded.

To remove a fish, delete its line.

## Add a project

Open `src/content/projects.js`. Paste this above the final `];` and fill it in:

```js
  {
    title: 'My project',
    text: 'One or two sentences about what it does.',
    tags: ['Python', 'Hackathon'],
    link: 'https://github.com/emmii0/my-project',
    image: '',
  },
```

- `link: ''` hides the "View code" link.
- To add a "Play" link, add a line like `play: '/world-traveler/index.html',`.
- **To update the World Traveler games:** in that project's `game` folder run `npm run build`. Then delete everything inside `public/world-traveler` here, and copy in everything from `game/dist`.
- Projects appear in the same order as in the file, so put your best one first.
- **To add a picture:** make a folder called `projects` inside `public`, put the picture in it, and write `image: '/projects/my-project.png'`. Leave the word `public` out of that path.

## Add a piece of writing

Make a new file in `src/content/writing/` with a name like `rain-on-the-roof.md`. Use small letters and dashes, with no spaces, because the name becomes the page's address: `/writing/rain-on-the-roof`.

Start the file like this:

```md
---
title: Rain on the roof
date: January 2027
---

This is the first paragraph.

Leave an empty line to start a new paragraph.
```

- It shows up on the Writing page by itself, newest first.
- Write the date as `January 2027` or `12 January 2027`.
- Only plain paragraphs work. Bold, links and headings inside the text aren't supported.

To remove a piece, delete its file.

## Add design work

1. Make a folder called `design` inside `public`, and put your image in it, for example `poster.png`. No spaces in the name.
2. Open `src/content/design.js` and add a line between the brackets:

```js
export const design = [
  { title: 'Poster', image: '/design/poster.png', caption: 'Event poster, 2026' },
];
```

The "Coming soon" message disappears once there's at least one piece.

Try to keep each picture under about 500 KB so the page loads quickly on phones. A free tool like https://squoosh.app can shrink them.

## Change your name, tagline and links

Open `src/content/site.js`.

- `tagline` is the big line under your name. Each piece of text in quotes is its own line.
- `hint` is the small line below that.
- Each of the `links` is a lily pad with a lotus. An empty `url: ''` hides that pad, which is why CV and Email don't show yet.

**To show your CV:** put the file in `public` as `cv.pdf`, then write `url: '/cv.pdf'`. Take your home address and phone number off it first, since anyone can download it.

**To show your email:** write `url: 'mailto:you@example.com'` with your own address. Anyone can see it, including spam robots.

There are places for four pads, so don't add more than four links.

## Change the About page

Open `src/content/about.js`.

- `title` is the big heading.
- `lede` is the larger first paragraph.
- Each text in `paragraphs` is one paragraph. The dragon finds its way around whatever you write.

## If something breaks

- **The page is blank or shows a red error:** it's nearly always a missing quote or comma in the line you just changed. The error names the file and line.
- **A picture doesn't show:** check that the spelling and capital letters match the file name exactly. `Poster.PNG` and `poster.png` are different online, even if both work on your computer.
- **You want to undo your edits since your last commit:** run the command below. It permanently throws away changes to existing files, so be sure first. Brand-new files stay, so delete those yourself.

```
git restore .
```

- **The live site didn't change:** refresh the page, then check that `git push` finished without an error. If it did, look at the latest deployment at https://vercel.com.
