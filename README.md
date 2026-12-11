<div align="center">

<img src="design/app-icon.svg" alt="" width="128">

# 3mfv

**A fast viewer for folders of 3MF files on macOS.**

macOS 14 or later · MIT licensed

<img src="release/notes/1.0.0/plates-dark.png" alt="3mfv showing every plate of a Bambu Studio project, with the folder tree and thumbnails in the sidebar" width="880">

</div>

---

## What it's for

Print files pile up. Downloads, remixes and slicer projects end up in nested folders with names that say little about
what's inside, and opening each one in a slicer just to see it is slow.

**3mfv** shows the whole folder at once. Choose a folder and it scans everything beneath it, lists every 3MF file in a
sidebar tree with a thumbnail beside it, and shows the plates of the selected file in a 3D view you can rotate.

## Features

- A **folder tree** of every 3MF file under the chosen folder, with a rendered thumbnail beside each file. Folders
  with no 3MF files in them are left out.
- A **3D view** of the selected file: every plate laid out the way the slicer has them, in the slicer's filament
  colours. Pick a plate, show or hide the bed, and see the underside of a print through the translucent bed.
- **Bambu Studio, Orca Slicer and PrusaSlicer** projects, the Production extension, and plain 3MF files from any
  other software.
- **Right-click** to rename, move to the Trash, reveal in Finder or open in Bambu Studio.
- **Quick Look.** Finder shows 3MF files with a picture of the model, and pressing Space shows every plate in 3D.
- Light and dark themes, and nine languages.

<p align="center">
  <img src="release/notes/1.0.0/library-light.png" alt="3mfv in the light theme, with a nested folder tree and a single model in the 3D view" width="820">
</p>

<p align="center">
  <img src="release/notes/1.0.0/finder-thumbnails.png" alt="A Finder window where every 3MF file shows a thumbnail of its model" width="600">
</p>

## Install

With [Homebrew](https://brew.sh):

```sh
brew install --cask paulchana/tap/3mfv
```

Or by hand:

1. Download `3mfv-<version>.dmg` from the [latest release](https://github.com/PaulChana/3mfv/releases/latest).
2. Open it and drag **3mfv** into **Applications**.
3. Open the app once, so Finder picks up the Quick Look thumbnails and previews.

3mfv needs an Apple silicon Mac with macOS 14 or later.

## Building

You need Xcode, [just](https://github.com/casey/just), CMake, Ninja, Node 22 and Rust.

```bash
just install    # Frontend dependencies
just run        # Run in development
just test       # Every test suite
just bundle     # A signed app bundle
```

`CLAUDE.md` describes the architecture and the rest of the commands.

## Licence

MIT. See [LICENSE](LICENSE). The third-party libraries 3mfv ships with are listed in the app's About box.
