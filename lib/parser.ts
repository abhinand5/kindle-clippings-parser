export interface Highlight {
  id: string;
  page?: string;
  location: string;
  dateAdded: string;
  content: string;
  type: 'highlight' | 'note' | 'bookmark';
  isClippingLimited: boolean;
  chapter?: string;
  color?: 'yellow' | 'blue' | 'pink' | 'orange' | 'green' | 'aqua';
}

export interface Book {
  id: string;
  originalTitle: string;
  customTitle: string;
  author: string;
  highlights: Highlight[];
  selected: boolean;
  hasClippingLimits: boolean;
}

export interface ParseResult {
  books: Book[];
  totalHighlights: number;
}

export interface HtmlHighlight {
  page?: string;
  location: string;
  content: string;
  type: 'highlight' | 'note';
  color?: string;
  chapter?: string;
}

export interface HtmlParseResult {
  title: string;
  author: string;
  highlights: HtmlHighlight[];
}

export const CLIPPING_LIMIT_MESSAGE = '<You have reached the clipping limit for this item>';

function generateId(): string {
  return Math.random().toString(36).substring(2, 11);
}

function extractAuthor(titleLine: string): { title: string; author: string } {
  // Try to extract author from parentheses at the end
  const authorMatch = titleLine.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (authorMatch) {
    return {
      title: authorMatch[1].trim(),
      author: authorMatch[2].trim()
    };
  }
  return {
    title: titleLine.trim(),
    author: 'Unknown Author'
  };
}

function parseMetadataLine(line: string): { page?: string; location: string; date: string; type: 'highlight' | 'note' | 'bookmark' } {
  let type: 'highlight' | 'note' | 'bookmark' = 'highlight';
  
  if (line.toLowerCase().includes('your note')) {
    type = 'note';
  } else if (line.toLowerCase().includes('your bookmark')) {
    type = 'bookmark';
  }

  // Extract page number
  const pageMatch = line.match(/page\s+(\d+(?:-\d+)?)/i);
  const page = pageMatch ? pageMatch[1] : undefined;

  // Extract location
  const locationMatch = line.match(/location\s+(\d+(?:-\d+)?)/i);
  const location = locationMatch ? locationMatch[1] : '';

  // Extract date - everything after "Added on"
  const dateMatch = line.match(/Added on\s+(.+)$/i);
  const date = dateMatch ? dateMatch[1].trim() : '';

  return { page, location, date, type };
}

// Parse HTML export from Kindle iOS app
export function parseHtmlExport(html: string): HtmlParseResult {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  
  // Extract book title
  const titleEl = doc.querySelector('.bookTitle');
  const title = titleEl?.textContent?.trim() || 'Unknown Title';
  
  // Extract author
  const authorEl = doc.querySelector('.authors');
  const author = authorEl?.textContent?.trim() || 'Unknown Author';
  
  // Extract highlights
  const highlights: HtmlHighlight[] = [];
  const noteHeadings = doc.querySelectorAll('.noteHeading');
  
  noteHeadings.forEach((heading) => {
    const headingText = heading.textContent || '';
    const noteTextEl = heading.nextElementSibling;
    
    if (!noteTextEl || !noteTextEl.classList.contains('noteText')) return;
    
    const content = noteTextEl.textContent?.trim() || '';
    
    // Determine type
    const type: 'highlight' | 'note' = headingText.toLowerCase().startsWith('note') ? 'note' : 'highlight';
    
    // Extract color
    const colorSpan = heading.querySelector('[class^="highlight_"]');
    const color = colorSpan?.className.replace('highlight_', '') || undefined;
    
    // Extract page - format: "Page 231"
    const pageMatch = headingText.match(/Page\s+(\d+)/i);
    const page = pageMatch ? pageMatch[1] : undefined;
    
    // Extract location - format: "Location 3002" or "Location 2929"
    const locationMatch = headingText.match(/Location\s+(\d+(?:-\d+)?)/i);
    const location = locationMatch ? locationMatch[1] : '';
    
    // Extract chapter - format: "- 12 Taking courage from science >" or "- Chapter 1 >"
    const chapterMatch = headingText.match(/-\s+(.+?)\s*>\s*Page/i);
    const chapter = chapterMatch ? chapterMatch[1].trim() : undefined;
    
    if (location) {
      highlights.push({
        page,
        location,
        content,
        type,
        color,
        chapter
      });
    }
  });
  
  return { title, author, highlights };
}

// Create a Book directly from HTML export (primary input)
export function createBookFromHtml(html: string): Book {
  const result = parseHtmlExport(html);
  
  const highlights: Highlight[] = result.highlights.map(h => ({
    id: generateId(),
    page: h.page,
    location: h.location,
    dateAdded: '',
    content: h.content,
    type: h.type,
    isClippingLimited: false,
    chapter: h.chapter,
    color: h.color as Highlight['color']
  }));
  
  return {
    id: generateId(),
    originalTitle: `${result.title} (${result.author})`,
    customTitle: result.title,
    author: result.author,
    highlights,
    selected: true,
    hasClippingLimits: false
  };
}

// Merge HTML highlights into a book's clipping-limited highlights
export function mergeHtmlHighlights(book: Book, htmlResult: HtmlParseResult): Book {
  const updatedHighlights = book.highlights.map(highlight => {
    // Try to find matching highlight by location
    const locationStart = parseInt(highlight.location.split('-')[0]);
    
    const match = htmlResult.highlights.find(h => {
      const htmlLocationStart = parseInt(h.location.split('-')[0]);
      // Match if locations are close (within 5 positions) to handle slight differences
      return Math.abs(locationStart - htmlLocationStart) <= 5;
    });
    
    if (match) {
      return {
        ...highlight,
        content: highlight.isClippingLimited ? match.content : highlight.content,
        isClippingLimited: false,
        chapter: match.chapter,
        color: match.color as Highlight['color']
      };
    }
    
    return highlight;
  });
  
  const stillHasLimits = updatedHighlights.some(h => h.isClippingLimited);
  
  return {
    ...book,
    highlights: updatedHighlights,
    hasClippingLimits: stillHasLimits
  };
}

export function parseClippings(content: string): ParseResult {
  // Normalize line endings and remove BOM
  const normalizedContent = content
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  // Split by the separator
  const entries = normalizedContent.split('==========').filter(entry => entry.trim());

  const booksMap = new Map<string, Book>();

  for (const entry of entries) {
    const lines = entry.trim().split('\n').map(l => l.replace(/^\uFEFF/, '').trim());
    
    if (lines.length < 3) continue;

    // First line is the book title (possibly with author)
    const titleLine = lines[0];
    const { title, author } = extractAuthor(titleLine);

    // Second line is the metadata
    const metadataLine = lines[1];
    if (!metadataLine.startsWith('-')) continue;

    const { page, location, date, type } = parseMetadataLine(metadataLine);

    // Content is everything after the empty line (line 2 is usually empty)
    const contentLines = lines.slice(3).filter(l => l.trim());
    const highlightContent = contentLines.join('\n');

    // Check if this highlight hit the clipping limit
    const isClippingLimited = highlightContent.includes(CLIPPING_LIMIT_MESSAGE);

    // Skip empty highlights and bookmarks without content (but keep clipping limited ones)
    if (!highlightContent && type !== 'bookmark' && !isClippingLimited) continue;

    // Create book key from original title
    const bookKey = titleLine.toLowerCase().trim();

    if (!booksMap.has(bookKey)) {
      booksMap.set(bookKey, {
        id: generateId(),
        originalTitle: titleLine,
        customTitle: title,
        author: author,
        highlights: [],
        selected: true,
        hasClippingLimits: false
      });
    }

    const book = booksMap.get(bookKey)!;
    
    // Update book's clipping limit flag
    if (isClippingLimited) {
      book.hasClippingLimits = true;
    }
    
    book.highlights.push({
      id: generateId(),
      page,
      location,
      dateAdded: date,
      content: isClippingLimited ? '' : highlightContent,
      type,
      isClippingLimited
    });
  }

  const books = Array.from(booksMap.values());
  const totalHighlights = books.reduce((sum, book) => sum + book.highlights.length, 0);

  // Sort books by number of highlights (most highlighted first)
  books.sort((a, b) => b.highlights.length - a.highlights.length);

  return { books, totalHighlights };
}

export function generateMarkdown(book: Book): string {
  const lines: string[] = [];
  
  // Title
  lines.push(`# ${book.customTitle}`);
  lines.push('');
  
  // Author
  if (book.author !== 'Unknown Author') {
    lines.push(`**Author:** ${book.author}`);
    lines.push('');
  }

  // Stats
  const highlightCount = book.highlights.filter(h => h.type === 'highlight').length;
  const noteCount = book.highlights.filter(h => h.type === 'note').length;
  const limitedCount = book.highlights.filter(h => h.isClippingLimited).length;
  
  const stats: string[] = [];
  if (highlightCount > 0) stats.push(`${highlightCount} highlight${highlightCount !== 1 ? 's' : ''}`);
  if (noteCount > 0) stats.push(`${noteCount} note${noteCount !== 1 ? 's' : ''}`);
  
  if (stats.length > 0) {
    lines.push(`*${stats.join(', ')}*`);
    lines.push('');
  }
  
  // Warning for clipping limits
  if (limitedCount > 0) {
    lines.push(`> ⚠️ **Note:** ${limitedCount} highlight${limitedCount !== 1 ? 's were' : ' was'} affected by Kindle's clipping limit and may be missing content.`);
    lines.push('');
  }

  lines.push('---');
  lines.push('');

  // Sort highlights by location
  const sortedHighlights = [...book.highlights].sort((a, b) => {
    const locA = parseInt(a.location.split('-')[0]) || 0;
    const locB = parseInt(b.location.split('-')[0]) || 0;
    return locA - locB;
  });

  // Check if we have chapter information
  const hasChapters = sortedHighlights.some(h => h.chapter);
  
  if (hasChapters) {
    // Group by chapter
    let currentChapter: string | undefined = undefined;
    
    for (const highlight of sortedHighlights) {
      if (highlight.type === 'bookmark') continue;
      
      // Add chapter heading when it changes
      if (highlight.chapter !== currentChapter) {
        currentChapter = highlight.chapter;
        if (currentChapter) {
          lines.push(`## ${currentChapter}`);
          lines.push('');
        }
      }

      // Add highlight
      renderHighlight(lines, highlight);
    }
  } else {
    // No chapters - flat list
    for (const highlight of sortedHighlights) {
      if (highlight.type === 'bookmark') continue;
      renderHighlight(lines, highlight);
    }
  }

  return lines.join('\n');
}

function renderHighlight(lines: string[], highlight: Highlight): void {
  if (highlight.type === 'note') {
    lines.push(`**📝 Note**`);
  }

  // Quote the highlight
  if (highlight.content) {
    lines.push(`> ${highlight.content.replace(/\n/g, '\n> ')}`);
  } else if (highlight.isClippingLimited) {
    lines.push(`> *[Clipping limit reached - content unavailable]*`);
  }

  // Metadata
  const meta: string[] = [];
  if (highlight.page) meta.push(`Page ${highlight.page}`);
  if (highlight.location) meta.push(`Location ${highlight.location}`);
  
  if (meta.length > 0) {
    lines.push(`— *${meta.join(' • ')}*`);
  }

  lines.push('');
}

export function sanitizeFilename(name: string): string {
  return name
    .replace(/[<>:"/\\|?*]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 100);
}
