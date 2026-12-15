---
title: Top 20 VS Code Keyboard Shortcuts to Improve Your Productivity
description: Master the top 20 VS Code keyboard shortcuts for Windows, Linux, and macOS. Includes a cheat sheet, multi-cursor tips, customization guide, and FAQs.
date: 2026-12-15
updated: 2026-12-15
author: Sanjay Kumar
category: Tools
subcategory: Visual Studio Code
tags:
  - Visual Studio Code
  - Keyboard Shortcuts
  - Productivity
  - Developer Tools
  - Web Development
  - Windows
  - macOS
  - Linux
featured: true
readingTime: auto
slug: top-20-vs-code-keyboard-shortcuts
---

Every time your hand leaves the keyboard to reach for the mouse—to expand a folder in the sidebar, scroll to a line, rename a variable manually, or click the Run button—your focus breaks for a few seconds. Across hundreds of edits a day, those tiny interruptions add up to real mental friction.

Learning **VS Code keyboard shortcuts** removes that drag. Whether you are a computer science student writing your first C++ program or a software engineer navigating a multi-service TypeScript monorepo, a small set of Visual Studio Code shortcuts keeps your hands on the keyboard and your attention on the code.

In this guide, you will learn the **top 20 VS Code keyboard shortcuts** verified for Windows, Linux, and macOS—organized by workflow, paired with practical examples, a printable quick-reference table, role-based recommendations, a customization walkthrough, and common pitfalls to avoid.

## Table of Contents

- [Why Should Developers Learn VS Code Keyboard Shortcuts?](#why-should-developers-learn-vs-code-keyboard-shortcuts)
- [Top 20 VS Code Keyboard Shortcuts Every Developer Should Know](#top-20-vs-code-keyboard-shortcuts-every-developer-should-know)
  - [1. File and Editor Management](#1-file-and-editor-management)
  - [2. Code Editing and Formatting](#2-code-editing-and-formatting)
  - [3. Navigation and Search](#3-navigation-and-search)
  - [4. Multi-Cursor Editing](#4-multi-cursor-editing)
  - [5. Terminal and Command Palette](#5-terminal-and-command-palette)
  - [6. Code Assistance and Debugging](#6-code-assistance-and-debugging)
- [Quick Reference Cheat Sheet](#quick-reference-cheat-sheet)
- [Most Useful VS Code Shortcuts for Different Developers](#most-useful-vs-code-shortcuts-for-different-developers)
- [How to Customize Keyboard Shortcuts in VS Code](#how-to-customize-keyboard-shortcuts-in-vs-code)
- [Tips to Master VS Code Keyboard Shortcuts](#tips-to-master-vs-code-keyboard-shortcuts)
- [Common Mistakes Developers Make](#common-mistakes-developers-make)
- [Frequently Asked Questions](#frequently-asked-questions)
- [Conclusion](#conclusion)

## Why Should Developers Learn VS Code Keyboard Shortcuts?

Mastering Visual Studio Code shortcuts pays off immediately across almost every stage of software development:

- **Faster code editing:** Moving lines, duplicating blocks, commenting out code, and renaming symbols take one keystroke instead of multiple drag-and-click gestures.
- **Reduced mouse dependency:** Keeping your hands on the home row minimizes repetitive wrist movement and keeps your editing rhythm steady.
- **Improved navigation:** Jumping directly to files (`Ctrl+P`), line numbers (`Ctrl+G`), or function definitions (`F12`) eliminates tedious scrolling through large projects.
- **Better multitasking:** Toggling the sidebar and integrated terminal lets you switch between writing code, running tests, and reading logs in less than a second.
- **Smoother debugging and refactoring:** Safe symbol renaming and instant formatting reduce human error when modifying shared codebases.

## Top 20 VS Code Keyboard Shortcuts Every Developer Should Know

The shortcuts below are verified against the official [VS Code Keybindings documentation](https://code.visualstudio.com/docs/getstarted/keybindings) and [VS Code Tips and Tricks](https://code.visualstudio.com/docs/getstarted/tips-and-tricks). Notice that Linux defaults occasionally differ from Windows (`Format Document` and `Copy Line Down` are two classic examples), so both are noted clearly.

### 1. File and Editor Management

#### 1. Quick Open File

- **What it does:** Opens a fuzzy search palette to jump straight to any file in your workspace.
- **Windows / Linux:** `Ctrl + P`
- **macOS:** `Cmd + P`
- **How it works:** Typing partial filename characters (like `hdr` for `src/components/layout/header.tsx`) ranks matching workspace files instantly.
- **Practical use case:** Switching between a page component, its CSS file, and its unit test without hunting through nested folders in the Explorer.
- **Example:** Press `Ctrl+P`, type `routes ts`, and hit `Enter` to open `src/app/sitemap.ts` in two seconds.
- **Productivity impact:** Replaces almost all manual folder clicking in medium-to-large repositories.

#### 2. Save File

- **What it does:** Writes unsaved changes in the active editor tab to disk (and triggers format-on-save if enabled).
- **Windows / Linux:** `Ctrl + S`
- **macOS:** `Cmd + S`
- **How it works:** Persists the active buffer immediately and fires any configured `onSave` actions such as Prettier formatting or ESLint auto-fixes.
- **Practical use case:** Triggering hot module reload in a [Next.js](/category/frameworks/next-js) dev server or saving before running a Python script.
- **Example:** Finish editing a React component, press `Ctrl+S` (`Cmd+S` on Mac), and watch the browser update immediately.
- **Productivity impact:** Keeps your code synced on disk and automates formatting checks on every save.

#### 3. Toggle Sidebar

- **What it does:** Shows or hides the Primary Side Bar (Explorer, Search, Source Control, Extensions).
- **Windows / Linux:** `Ctrl + B`
- **macOS:** `Cmd + B`
- **How it works:** Collapses the left-hand (or right-hand) sidebar panel so your editor tabs expand across the full window width.
- **Practical use case:** Opening two files side by side on a 13-inch or 14-inch laptop screen without cramped horizontal scrolling.
- **Example:** Locate a file via Explorer, press `Ctrl+B` (`Cmd+B`) to hide the sidebar while reading long stack traces or wide tables, then press it again when needed.
- **Productivity impact:** Maximizes screen real estate on smaller displays without resizing windows.

#### 4. Close Current Editor

- **What it does:** Closes the currently focused editor tab.
- **Windows / Linux:** `Ctrl + W`
- **macOS:** `Cmd + W`
- **How it works:** Closes the active tab (prompting to save only if unsaved changes exist).
- **Practical use case:** Cleaning up dozens of tabs accumulated while tracing a bug across multiple modules.
- **Example:** Inspect a third-party type definition via `F12`, read the interface, and press `Ctrl+W` (`Cmd+W`) to return immediately to your previous file.
- **Productivity impact:** Prevents tab clutter from slowing down file switching.

### 2. Code Editing and Formatting

#### 5. Toggle Line Comment

- **What it does:** Comments or uncomments the current line or every line in your selection.
- **Windows / Linux:** `Ctrl + /`
- **macOS:** `Cmd + /`
- **How it works:** Automatically inserts the right comment syntax for the active file type (`//` in JS/C++/Java, `#` in Python/YAML, `<!-- -->` in HTML).
- **Practical use case:** Temporarily disabling a configuration flag or logging statement while isolating a bug.
- **Example:** Highlight three middleware lines in an Express.js router and press `Ctrl+/` (`Cmd+/`) to comment them out together.
- **Productivity impact:** Saves typing comment delimiters manually and works uniformly across every language.

#### 6. Move Line Up or Down

- **What it does:** Shifts the current line or selected block up or down one line at a time.
- **Windows / Linux:** `Alt + Up Arrow` / `Alt + Down Arrow`
- **macOS:** `Option + Up Arrow` / `Option + Down Arrow`
- **How it works:** Swaps the selected lines cleanly with adjacent lines without touching your clipboard.
- **Practical use case:** Reordering imports, moving a `return` statement outside an `if` block, or sorting JSON keys.
- **Example:** Place your cursor on a misordered array item, press `Alt+Up` (`Option+Up`) twice, and keep your clipboard intact.
- **Productivity impact:** Replaces cut-and-paste line reordering with zero cursor repositioning.

#### 7. Duplicate Line (Copy Line Down or Up)

- **What it does:** Clones the current line or selected block directly below or above the original.
- **Windows:** `Shift + Alt + Down Arrow` / `Shift + Alt + Up Arrow`
- **Linux:** `Ctrl + Shift + Alt + Down Arrow` / `Ctrl + Shift + Alt + Up Arrow` *(some desktop environments reserve `Shift+Alt+Arrow`)*
- **macOS:** `Shift + Option + Down Arrow` / `Shift + Option + Up Arrow`
- **How it works:** Duplicates the line in place without overwriting whatever you already have copied in your system clipboard.
- **Practical use case:** Writing multiple similar test assertions, CSS rules, or object properties.
- **Example:** Write one `assert.equal(...)` check, press `Shift+Alt+Down` (`Shift+Option+Down` on Mac) three times, and tweak the arguments.
- **Productivity impact:** Cuts repetitive copy-paste cycles in half when creating structured lists or test cases.

#### 8. Delete Line

- **What it does:** Removes the entire current line (or all lines touched by a selection) in one stroke.
- **Windows / Linux:** `Ctrl + Shift + K`
- **macOS:** `Cmd + Shift + K`
- **How it works:** Deletes the full line including its newline character without needing to select from start to end.
- **Practical use case:** Removing leftover `console.log()` calls, unused variables, or dead imports.
- **Example:** Spot a debug print statement, press `Ctrl+Shift+K` (`Cmd+Shift+K`), and keep editing with your clipboard untouched.
- **Productivity impact:** Much faster than highlighting a whole line with `Shift+End` or the mouse before pressing `Backspace`.

#### 9. Format Document

- **What it does:** Formats the entire active file using your configured default formatter (such as Prettier, Black, or `rustfmt`).
- **Windows:** `Shift + Alt + F`
- **Linux:** `Ctrl + Shift + I`
- **macOS:** `Shift + Option + F`
- **How it works:** Invokes `editor.action.formatDocument` using the language's registered formatter extension or VS Code's built-in formatter.
- **Practical use case:** Tidying up a messy JSON payload pasted from an API response or cleaning indentation after heavy refactoring.
- **Example:** Paste unformatted JSON into `config.json` and press `Shift+Alt+F` (Windows), `Ctrl+Shift+I` (Linux), or `Shift+Option+F` (Mac) to indent it cleanly.
- **Productivity impact:** Enforces clean readability instantly—see our [Top 30 VS Code Extensions](/articles/top-30-vs-code-extensions) guide for pairing Prettier and ESLint cleanly.

### 3. Navigation and Search

#### 10. Find in File

- **What it does:** Opens the in-file search widget pre-filled with any currently selected text.
- **Windows / Linux:** `Ctrl + F`
- **macOS:** `Cmd + F`
- **How it works:** Highlights every match in the active document and shows match positions in the scrollbar overview ruler (supports case-sensitive, whole-word, and regex toggles).
- **Practical use case:** Locating where a configuration constant or CSS class is referenced inside a long file.
- **Example:** Double-click a variable name and press `Ctrl+F` (`Cmd+F`), then hit `Enter` to cycle through every occurrence.
- **Productivity impact:** Eliminates blind scrolling through files that are hundreds of lines long.

#### 11. Replace in File

- **What it does:** Opens the Find and Replace bar inside the current file.
- **Windows / Linux:** `Ctrl + H`
- **macOS:** `Option + Cmd + F`
- **How it works:** Lets you step through matches and replace them individually (`Enter`) or all at once (`Ctrl+Alt+Enter` / `Option+Cmd+Enter`), including regex capture groups (`$1`, `$2`).
- **Practical use case:** Updating hardcoded API route prefixes or converting class names within a single template file.
- **Example:** Press `Ctrl+H` (`Option+Cmd+F` on Mac), search `http://`, and replace matching local URLs selectively.
- **Productivity impact:** Gives you fast, controlled local edits—especially when you only want string replacement rather than semantic symbol renaming.

#### 12. Find Across Files

- **What it does:** Opens the workspace-wide Search sidebar to search across every non-ignored file in your project.
- **Windows / Linux:** `Ctrl + Shift + F`
- **macOS:** `Cmd + Shift + F`
- **How it works:** Uses ripgrep under the hood to scan thousands of files in milliseconds, with optional glob filters (`files to include` / `files to exclude`).
- **Practical use case:** Tracking down every file that mentions an error message, environment variable, or deprecated API endpoint.
- **Example:** Press `Ctrl+Shift+F` (`Cmd+Shift+F`), type `NEXT_PUBLIC_SITE_URL`, and filter `files to include` to `src/**`.
- **Productivity impact:** Turns whole-codebase audits into a two-second lookup.

#### 13. Go to Line

- **What it does:** Jumps the cursor directly to a specific line number (and optional column) in the active file.
- **Windows / Linux:** `Ctrl + G`
- **macOS:** `Ctrl + G` *(note: uses `Ctrl`, not `Cmd`, on macOS by default)*
- **How it works:** Opens Quick Open pre-populated with `:`, allowing you to type `:line` or `:line:column`.
- **Practical use case:** Jumping straight to the line number reported in a compiler error, TypeScript diagnostic, or runtime stack trace.
- **Example:** See `schema.ts:45` in your terminal output, open `schema.ts`, press `Ctrl+G`, type `45`, and press `Enter`.
- **Productivity impact:** Zero time wasted reading scrollbar line numbers.

### 4. Multi-Cursor Editing

#### 14. Add Multiple Cursors (Above / Below or Click)

- **What it does:** Places additional cursors vertically above/below the current line—or at arbitrary positions with a modifier click.
- **Windows:** `Ctrl + Alt + Up Arrow` / `Ctrl + Alt + Down Arrow` (or `Alt + Click`)
- **Linux:** `Shift + Alt + Up Arrow` / `Shift + Alt + Down Arrow` (or `Alt + Click`)
- **macOS:** `Option + Cmd + Up Arrow` / `Option + Cmd + Down Arrow` (or `Option + Click`)
- **How it works:** Every cursor types, deletes, and navigates independently in sync.
- **Practical use case:** Wrapping five plain strings in quotes and commas to turn them into a JSON array or TypeScript union type.
- **Example:** Press `Ctrl+Alt+Down` (Windows) four times across five adjacent lines, then press `"` -> `End` -> `",` to quote all five lines simultaneously.
- **Productivity impact:** Eliminates repetitive per-line editing on aligned data, lists, and HTML attributes.

#### 15. Select All Occurrences of Current Selection

- **What it does:** Places a cursor on every matching occurrence of the selected word or phrase in the active file (or use `Ctrl+D` / `Cmd+D` to add matches one by one).
- **Windows / Linux:** `Ctrl + Shift + L` (one-by-one: `Ctrl + D`)
- **macOS:** `Cmd + Shift + L` (one-by-one: `Cmd + D`)
- **How it works:** Highlights every exact match in the file simultaneously so one edit updates all of them in real time.
- **Practical use case:** Changing repeated CSS property names, Markdown list markers, or local string literals across a single file.
- **Example:** Select `color-primary` in a stylesheet, press `Ctrl+Shift+L` (`Cmd+Shift+L`), and type `accent` to update every instance immediately.
- **Productivity impact:** Faster than opening Find and Replace for quick single-file multi-edits.

### 5. Terminal and Command Palette

#### 16. Command Palette

- **What it does:** Opens VS Code's universal command launcher where every editor action, extension command, and setting shortcut is searchable.
- **Windows / Linux:** `Ctrl + Shift + P` (or `F1`)
- **macOS:** `Cmd + Shift + P` (or `F1`)
- **How it works:** Typing keywords (like `reload window`, `running extensions`, or `sort lines`) filters all available commands and also shows their assigned keybindings next to each command.
- **Practical use case:** Running infrequent commands—such as **TypeScript: Restart TS Server** or **Developer: Show Running Extensions**—without memorizing extra shortcuts.
- **Example:** Press `Ctrl+Shift+P` (`Cmd+Shift+P`), type `restart ts`, and press `Enter` after installing a new npm package.
- **Productivity impact:** Serves as both an instant command launcher and a built-in shortcut discovery tool.

#### 17. Toggle Integrated Terminal

- **What it does:** Opens or hides VS Code's built-in terminal pane (PowerShell, Bash, Zsh, or Command Prompt).
- **Windows / Linux:** ``Ctrl + ` `` (Control + Backtick)
- **macOS:** ``Ctrl + ` `` (Control + Backtick—uses `Ctrl`, not `Cmd`)
- **How it works:** Focuses your terminal session in the bottom panel when opened and returns focus to your editor when toggled off.
- **Practical use case:** Running `npm test`, `git status`, `pytest`, or `cargo check` without switching out to a separate OS terminal window.
- **Example:** Edit a file, press ``Ctrl+` ``, run `npm run typecheck`, and press ``Ctrl+` `` again to reclaim full editor height.
- **Productivity impact:** Keeps editing, testing, and Git commands inside one keyboard-driven loop (pair this with our [25 Essential Terminal Commands](/articles/essential-terminal-commands-for-developers) guide).

#### 18. Open Keyboard Shortcuts

- **What it does:** Opens the searchable Keyboard Shortcuts editor so you can inspect, change, or debug keybindings.
- **Windows / Linux:** `Ctrl + K Ctrl + S` (a two-step chord: press `Ctrl+K`, release, then press `Ctrl+S`)
- **macOS:** `Cmd + K Cmd + S`
- **How it works:** Displays every VS Code and extension command alongside its keybinding, `when` context condition, and source (`System` vs `User`).
- **Practical use case:** Checking why a shortcut isn't firing or assigning a custom keybinding to a command you run every hour.
- **Example:** Press `Ctrl+K Ctrl+S` (`Cmd+K Cmd+S`), search `duplicate`, and inspect or rebind `Copy Line Down`.
- **Productivity impact:** Puts complete control over your editor ergonomics two chords away.

### 6. Code Assistance and Debugging

#### 19. Go to Definition

- **What it does:** Jumps directly to where a function, class, type, variable, or imported module is declared.
- **Windows / Linux:** `F12` (note: on some laptops, hold `Fn + F12` if function keys default to media controls)
- **macOS:** `F12`
- **How it works:** Queries the active language server (TypeScript, Pylance, Java, C/C++, `rust-analyzer`) to resolve the exact symbol definition, even across files or `node_modules`.
- **Practical use case:** Checking what parameters a helper function expects or inspecting the exact Zod schema fields used in an API route.
- **Example:** Place your cursor on `getAllArticles()` inside `src/app/page.tsx` and press `F12` to jump straight to its implementation in `content.ts`.
- **Productivity impact:** Saves minutes of manual file searching when reading unfamiliar or multi-layered codebases.

#### 20. Rename Symbol

- **What it does:** Safely renames a variable, function, component, or class across all references in your project (not just blind text matching).
- **Windows / Linux:** `F2`
- **macOS:** `F2`
- **How it works:** Uses semantic language-server awareness to update declarations, imports, and call sites across files without touching unrelated comments or identically named properties in other scopes.
- **Practical use case:** Renaming a React prop or TypeScript function across 15 importing files cleanly in one step.
- **Example:** Click on `fetchUserData`, press `F2`, type `getUserProfile`, and press `Enter`—VS Code updates every valid import and call site automatically.
- **Productivity impact:** Turns risky multi-file manual refactors into a safe, one-second operation.

---

## Quick Reference Cheat Sheet

Save or bookmark this comparison table as a **VS Code keyboard shortcuts cheat sheet** across Windows, Linux, and macOS:

| Action | Windows/Linux | macOS |
| :--- | :--- | :--- |
| Quick Open File | `Ctrl + P` | `Cmd + P` |
| Save File | `Ctrl + S` | `Cmd + S` |
| Toggle Sidebar | `Ctrl + B` | `Cmd + B` |
| Close Current Editor | `Ctrl + W` | `Cmd + W` |
| Toggle Line Comment | `Ctrl + /` | `Cmd + /` |
| Move Line Up / Down | `Alt + Up` / `Alt + Down` | `Option + Up` / `Option + Down` |
| Duplicate Line Up / Down | Win: `Shift + Alt + Up/Down` / Linux: `Ctrl + Shift + Alt + Up/Down` | `Shift + Option + Up/Down` |
| Delete Line | `Ctrl + Shift + K` | `Cmd + Shift + K` |
| Format Document | Win: `Shift + Alt + F` / Linux: `Ctrl + Shift + I` | `Shift + Option + F` |
| Find in File | `Ctrl + F` | `Cmd + F` |
| Replace in File | `Ctrl + H` | `Option + Cmd + F` |
| Find Across Files | `Ctrl + Shift + F` | `Cmd + Shift + F` |
| Go to Line | `Ctrl + G` | `Ctrl + G` |
| Add Multiple Cursors (Vertically) | Win: `Ctrl + Alt + Up/Down` / Linux: `Shift + Alt + Up/Down` | `Option + Cmd + Up/Down` |
| Select All Occurrences | `Ctrl + Shift + L` | `Cmd + Shift + L` |
| Command Palette | `Ctrl + Shift + P` (or `F1`) | `Cmd + Shift + P` (or `F1`) |
| Toggle Integrated Terminal | ``Ctrl + ` `` | ``Ctrl + ` `` |
| Open Keyboard Shortcuts | `Ctrl + K Ctrl + S` | `Cmd + K Cmd + S` |
| Go to Definition | `F12` | `F12` |
| Rename Symbol | `F2` | `F2` |

---

## Most Useful VS Code Shortcuts for Different Developers

Not every workflow relies on the same shortcuts equally. Prioritize these subsets based on your stack:

- **Programming beginners:** Start with `Ctrl+S` (Save), `Ctrl+/` (Comment), `Ctrl+Shift+K` (Delete Line), `Shift+Alt+F` / `Shift+Option+F` (Format Document), and ``Ctrl+` `` (Terminal) so your code stays clean and easy to run.
- **Frontend developers:** Rely on `Ctrl+P` (Quick Open), `Ctrl+B` (Toggle Sidebar for side-by-side CSS/JSX previews), `Ctrl+Shift+L` (multi-edit Tailwind or HTML classes), and `F12` (jump to component definitions).
- **Backend developers:** Lean on `Ctrl+Shift+F` (Find Across Files for endpoints and env vars), `Ctrl+G` (jump to stack trace line numbers), ``Ctrl+` `` (run migrations/tests), and `F2` (refactor service/DTO symbols safely).
- **Full-stack developers:** Combine `Ctrl+P`, `F12`, `F2`, and `Ctrl+Shift+F` to move smoothly between frontend components and backend API contracts.
- **Python developers:** Pair `F12` (via Pylance) and `F2` with `Ctrl+/` and ``Ctrl+` `` for rapid Pytest and virtual environment workflows (explore our [Python category](/category/programming/python)).
- **Java developers:** Use `F12`, `F2`, `Ctrl+G`, and `Format Document` heavily to navigate verbose package hierarchies and class signatures cleanly (see [Java guides](/category/programming/java)).
- **C and C++ developers:** `F12` (jump between `.h` headers and `.cpp` definitions), `Ctrl+G` (compiler error line numbers), and `F2` save substantial navigation time (see [C++ guides](/category/programming/cpp)).
- **Data scientists:** Use `Ctrl+P` to jump between notebooks and helper modules, `Alt+Up/Down` (`Option+Up/Down`) to reorder pipeline steps, and `Ctrl+Shift+L` to update column names across scripts.

---

## How to Customize Keyboard Shortcuts in VS Code

If a default keybinding feels awkward or clashes with your OS desktop environment, VS Code makes customization straightforward:

1. **Open the Keyboard Shortcuts editor:** Press `Ctrl+K Ctrl+S` (Windows/Linux) or `Cmd+K Cmd+S` (macOS), or click the **Gear** icon in the bottom-left corner and choose **Keyboard Shortcuts**.
2. **Search for a command:** Type the command name (e.g., `Format Document`) or search by keystroke by clicking the **Record Keys** icon (`Alt+K` / `Option+K`) inside the search box.
3. **Change an existing shortcut:** Double-click the row (or click the pencil icon) for the command, press your desired new key combination, and hit `Enter`.
4. **Assign a new shortcut to an unbound command:** Search for any command that shows a blank Keybinding column, double-click it, press your shortcut, and press `Enter`.
5. **Remove or reset a custom keybinding:** Right-click the modified row and select **Remove Keybinding** (`Delete`) or **Reset Keybinding** to restore the default.
6. **Resolve shortcut conflicts:** Right-click any entry and choose **Show Same Keybindings** to see every command bound to that keystroke. Adjust the `when` expression (such as `editorTextFocus`) or remove the duplicate binding.
7. **Edit `keybindings.json` directly:** Click the **Open Keyboard Shortcuts (JSON)** icon in the top-right corner of the Keyboard Shortcuts tab to view or version-control raw JSON rules:

```json title="keybindings.json"
[
  {
    "key": "ctrl+shift+d",
    "command": "editor.action.copyLinesDownAction",
    "when": "editorTextFocus && !editorReadonly"
  },
  {
    "key": "ctrl+shift+k",
    "command": "editor.action.deleteLines",
    "when": "textInputFocus"
  }
]
```

---

## Tips to Master VS Code Keyboard Shortcuts

- **Learn 3 to 5 shortcuts at a time:** Trying to memorize 20 keybindings on day one usually fails. Pick three (`Ctrl+P`, `Ctrl+Shift+P`, ``Ctrl+` ``) for week one, then add three more once those feel automatic.
- **Practice during real coding:** Whenever you catch yourself reaching for the mouse to save, comment, or open a file, pause and use the shortcut instead.
- **Use the Command Palette as a teacher:** Every command in `Ctrl+Shift+P` (`Cmd+Shift+P`) displays its keyboard shortcut right next to its label—check it every time you trigger an action by name.
- **Respect OS-specific patterns:** Notice where macOS keeps `Ctrl` (like ``Ctrl+` `` for Terminal and `Ctrl+G` for Go to Line) instead of switching to `Cmd`.
- **Keep a printable cheat sheet nearby:** Run **Help: Keyboard Shortcuts Reference** from the Command Palette (`Ctrl+K Ctrl+R` / `Cmd+K Cmd+R`) to open Microsoft's official PDF reference for your OS.

---

## Common Mistakes Developers Make

- **Confusing Windows and macOS modifier keys:** Assuming `Ctrl` always translates 1:1 to `Cmd` fails on shortcuts like `Replace` (`Ctrl+H` vs `Option+Cmd+F`) and `Go to Line` (`Ctrl+G` on both).
- **Assuming Linux and Windows share every default:** On Linux, `Format Document` (`Ctrl+Shift+I`) and `Copy Line Down` (`Ctrl+Shift+Alt+Down`) differ from Windows to avoid desktop environment conflicts.
- **Ignoring OS and extension keybinding conflicts:** Extensions (or desktop managers like GNOME and Windows tiling tools) sometimes intercept `Alt+Up/Down` or `Ctrl+Alt+Arrow` keys. Use **Record Keys** in Keyboard Shortcuts to spot overrides quickly.
- **Using outdated shortcut cheat sheets:** Third-party blog graphics from years ago often list deprecated or extension-specific shortcuts as defaults. Always verify against [official VS Code keybindings](https://code.visualstudio.com/docs/getstarted/keybindings).
- **Forgetting you can rebind uncomfortable chords:** If a default shortcut hurts your wrist or clashes with your keyboard layout (such as ISO vs ANSI `/` positions), remap it in `keybindings.json`.

---

## Frequently Asked Questions

### 1. What are the most useful VS Code keyboard shortcuts?
The highest-leverage shortcuts for daily coding are **Quick Open** (`Ctrl+P` / `Cmd+P`), **Command Palette** (`Ctrl+Shift+P` / `Cmd+Shift+P`), **Toggle Terminal** (``Ctrl+` ``), **Find in File** (`Ctrl+F` / `Cmd+F`), **Go to Definition** (`F12`), and **Rename Symbol** (`F2`).

### 2. What is the shortcut to open the Command Palette in VS Code?
Press `Ctrl+Shift+P` (or `F1`) on Windows and Linux, and `Cmd+Shift+P` (or `F1`) on macOS.

### 3. How do I open the terminal in VS Code?
Press ``Ctrl+` `` (Control + Backtick) on Windows, Linux, and macOS to toggle the integrated terminal pane.

### 4. What is the shortcut to format code in VS Code?
Press `Shift+Alt+F` on Windows, `Ctrl+Shift+I` on Linux, or `Shift+Option+F` on macOS. Make sure a default formatter is configured for that file type if nothing happens.

### 5. How do I duplicate a line in VS Code?
Press `Shift+Alt+Down` (or `Up`) on Windows, `Ctrl+Shift+Alt+Down` (or `Up`) on Linux, or `Shift+Option+Down` (or `Up`) on macOS.

### 6. How do I select multiple lines in VS Code?
Hold `Alt+Click` (Windows/Linux) or `Option+Click` (macOS) to place cursors anywhere, or add cursors vertically with `Ctrl+Alt+Down` (Windows), `Shift+Alt+Down` (Linux), or `Option+Cmd+Down` (macOS).

### 7. What is the shortcut to find and replace text?
Press `Ctrl+H` on Windows and Linux, or `Option+Cmd+F` on macOS for in-file Find and Replace. Use `Ctrl+Shift+H` (`Shift+Cmd+H` on Mac) to replace across workspace files.

### 8. How do I open a file quickly in VS Code?
Press `Ctrl+P` on Windows/Linux or `Cmd+P` on macOS to open Quick Open, then type part of the filename or path.

### 9. Can I customize keyboard shortcuts in VS Code?
Yes. Press `Ctrl+K Ctrl+S` (`Cmd+K Cmd+S` on macOS) to open the Keyboard Shortcuts editor, or edit your `keybindings.json` file directly.

### 10. Are VS Code shortcuts the same on Windows and Mac?
No. Most `Ctrl` shortcuts become `Cmd` and `Alt` becomes `Option`, while some commands (`Ctrl+G`, ``Ctrl+` ``, `Option+Cmd+F` for Replace) differ intentionally to avoid macOS system conflicts.

### 11. How do I see all available VS Code shortcuts?
Open `Ctrl+K Ctrl+S` (`Cmd+K Cmd+S` on Mac) to browse every bound and unbound command, or run **Help: Keyboard Shortcuts Reference** from the Command Palette.

### 12. How can I become faster at coding in VS Code?
Adopt three to five shortcuts per week, rely on Quick Open and the Command Palette rather than mouse clicks, and pair clean keybindings with the [top VS Code extensions](/articles/top-30-vs-code-extensions) for your stack.

---

## Conclusion

Mastering **VS Code keyboard shortcuts** is one of the fastest ways to make everyday coding smoother, quieter, and more focused. You do not need to memorize hundreds of combinations—just start with file navigation (`Ctrl+P` / `Cmd+P`), the Command Palette (`Ctrl+Shift+P` / `Cmd+Shift+P`), terminal toggling (``Ctrl+` ``), and core editing shortcuts (`Ctrl+/`, `F12`, `F2`).

Practice a handful of new shortcuts each week until they become muscle memory, and customize anything that feels uncomfortable in `keybindings.json`. Which VS Code shortcut saves you the most time every day? Share your favorite combination in the comments and pass this cheat sheet along to your teammates.
