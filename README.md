# Kindle Clippings Parser

A clean, Next.js-based tool to parse your Kindle highlights and export them as beautifully formatted Markdown files.

![Preview](preview.png)

## Features

- 📁 **Drag & Drop Upload** - Simply drop your `My Clippings.txt` or HTML export file
- 📚 **Book Organization** - Automatically groups highlights by book
- ✏️ **Edit Titles** - Rename books (great for sideloaded content with weird filenames)
- 👁️ **Preview Markdown** - See the output before downloading
- 📥 **Flexible Export** - Download individual files or all selected as a ZIP
- 📖 **Chapter Support** - HTML exports include chapter info for organized output
- 🎨 **Highlight Colors** - Preserves your color-coded highlights from Kindle
- ⚠️ **Clipping Limit Recovery** - Import HTML exports to recover highlights that hit Kindle's clipping limit
- 🎨 **Beautiful UI** - Warm, book-inspired design that's pleasant to use

## Input Formats

### My Clippings.txt (Multiple Books)
The standard clippings file from your Kindle device containing highlights from all books.

**Location:** Connect Kindle via USB → `documents/My Clippings.txt`

### HTML Export (Single Book, Richer Data)
Export from the Kindle app with chapter names and highlight colors.

**How to export:**
1. Open Kindle app on iOS/Android
2. Go to the book → tap the **notebook icon**
3. Tap **Share** → **Export Notebook**
4. Choose any citation style (APA, MLA, Chicago)
5. Save the HTML file

**Why use HTML?**
- ✅ Includes chapter names (organized output)
- ✅ Preserves highlight colors
- ✅ No clipping limits
- ✅ Can be merged with existing clippings data

## Getting Started

### Prerequisites

- Node.js 18+ installed
- Your Kindle's `My Clippings.txt` file

### Installation

```bash
# Clone or copy the project
cd kindle-clippings-parser

# Install dependencies
npm install

# Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Finding Your Clippings File

1. Connect your Kindle to your computer via USB
2. Navigate to the Kindle drive
3. Find `documents/My Clippings.txt`
4. Copy this file to your computer

## Usage

1. **Upload** - Drag and drop your `My Clippings.txt` file (or click to browse)
2. **Review** - See all your books and their highlights
3. **Edit** - Click the edit icon to rename any book title
4. **Select** - Check the books you want to export
5. **Preview** - Click the eye icon to see the markdown output
6. **Download** - Get individual markdown files or a ZIP of all selected

## Handling Clipping Limits

Kindle enforces a clipping limit on some books (typically ~10% of the book's content). When you hit this limit, highlights are recorded as `<You have reached the clipping limit for this item>` instead of the actual text.

### How to Recover Limited Highlights

When the parser detects clipping-limited highlights, it will show a warning banner. To recover the missing content:

1. Open the **Kindle app on iOS**
2. Go to the affected book → tap the **notebook icon**
3. Tap **Share** → **Export Notebook**
4. Choose any citation style (APA, MLA, Chicago)
5. Save the HTML file
6. Click the **code file icon** (📄) on the affected book in the parser
7. Upload the HTML file - your highlights will be recovered!

The parser matches highlights by location, so even if you've continued highlighting after hitting the limit, everything will merge correctly.

## Output Format

Each book exports as a clean Markdown file. When chapter info is available (from HTML export), highlights are grouped by chapter:

```markdown
# Book Title

**Author:** Author Name

*42 highlights, 3 notes*

---

## Chapter 1: Introduction

> Your first highlight here...

— *Page 10 • Location 150*

> Another highlight from chapter 1...

— *Page 15 • Location 220*

## Chapter 2: Getting Started

> A highlight from chapter 2...

— *Page 25 • Location 380*
```

Without chapter info (from My Clippings.txt), highlights are listed in location order without chapter groupings.

## Tech Stack

- **Next.js 14** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **JSZip** - ZIP file generation
- **FileSaver.js** - Client-side file downloads
- **Lucide React** - Icons

## Supported Highlight Types

- ✅ Highlights
- ✅ Notes
- ✅ Bookmarks (metadata only)
- ✅ HTML exports from Kindle iOS app

## Notes on Sideloaded Books

If you sideload books (e.g., from Anna's Archive), the filename might not match the actual book title. Use the edit feature to rename books to their proper titles before exporting.

## License

MIT
