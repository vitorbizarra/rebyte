# Roadmap

1. **Foundation** (v0.1.0): design system, navigation, live CPU, memory and drives,
   read-only startup list, storage explorer, signed updates.
2. **Cleaner** (built): scan, categories, selection, confirmation, cleanup.
3. **Memory** processes and **Processes** (built), **Startup** changes.

## Storage explorer: disk ring (built)

A ring chart of what fills a drive or folder. Suggested after seeing the Space Lens in
Clean Uai, and drawn with radial ticks like the charts on indx.co. The code here is
Rebyte's own.

- The centre is the current folder and its size. Each ring outwards is one folder
  level, and a longer arc means more space.
- Hover or arrow keys show the name, size and share. Click or Enter opens a folder;
  the centre or Backspace goes back up.
- Small items are grouped into "Other", so arcs stay large enough to read and select.
- A table beside the ring lists the same folders and files, largest first.
- The scan is read-only, runs on a worker thread, reports progress through a channel
  and can be cancelled. The full tree stays in Rust, and the UI asks only for the
  levels it draws.
- Junctions and symbolic links are not followed, so nothing is counted twice. Folders
  that cannot be read are listed as such.
