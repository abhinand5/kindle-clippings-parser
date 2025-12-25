'use client';

import { useState, useCallback, useRef, useMemo } from 'react';
import { 
  Upload, 
  BookOpen, 
  Download, 
  Check, 
  X, 
  Edit3, 
  FileText,
  ChevronDown,
  ChevronRight,
  Highlighter,
  StickyNote,
  Trash2,
  Archive,
  Eye,
  AlertTriangle,
  FileCode
} from 'lucide-react';
import { parseClippings, generateMarkdown, sanitizeFilename, parseHtmlExport, mergeHtmlHighlights, createBookFromHtml, Book, Highlight, CLIPPING_LIMIT_MESSAGE } from '@/lib/parser';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

export default function Home() {
  const [books, setBooks] = useState<Book[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [expandedBookId, setExpandedBookId] = useState<string | null>(null);
  const [previewBook, setPreviewBook] = useState<Book | null>(null);
  const [htmlUploadBookId, setHtmlUploadBookId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const htmlInputRef = useRef<HTMLInputElement>(null);

  const booksWithClippingLimits = useMemo(() => books.filter(b => b.hasClippingLimits), [books]);

  const selectedBooks = useMemo(() => books.filter(b => b.selected), [books]);
  const totalHighlights = useMemo(() => 
    books.reduce((sum, b) => sum + b.highlights.length, 0), 
    [books]
  );

  const handleFile = useCallback((file: File) => {
    const fileName = file.name.toLowerCase();
    const isTxt = fileName.endsWith('.txt');
    const isHtml = fileName.endsWith('.html') || fileName.endsWith('.htm');
    
    if (!isTxt && !isHtml) {
      alert('Please upload a .txt (My Clippings) or .html (Kindle export) file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      
      if (isTxt) {
        // Parse My Clippings.txt - can contain multiple books
        const result = parseClippings(content);
        setBooks(result.books);
      } else {
        // Parse HTML export - single book, but with richer metadata
        const newBook = createBookFromHtml(content);
        setBooks(prev => {
          // Check if book already exists (by title + author)
          const existingIndex = prev.findIndex(
            b => b.customTitle.toLowerCase() === newBook.customTitle.toLowerCase() &&
                 b.author.toLowerCase() === newBook.author.toLowerCase()
          );
          
          if (existingIndex >= 0) {
            // Merge with existing book - HTML data takes precedence for metadata
            const existing = prev[existingIndex];
            const merged = mergeHtmlHighlights(existing, parseHtmlExport(content));
            // Also add any highlights from HTML that aren't in existing
            const existingLocations = new Set(existing.highlights.map(h => h.location));
            const newHighlights = newBook.highlights.filter(h => !existingLocations.has(h.location));
            
            const updatedBook = {
              ...merged,
              highlights: [...merged.highlights, ...newHighlights]
            };
            
            const updated = [...prev];
            updated[existingIndex] = updatedBook;
            return updated;
          }
          
          // Add as new book
          return [...prev, newBook];
        });
      }
      
      setExpandedBookId(null);
      setPreviewBook(null);
    };
    reader.readAsText(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const toggleBook = useCallback((id: string) => {
    setBooks(prev => prev.map(b => 
      b.id === id ? { ...b, selected: !b.selected } : b
    ));
  }, []);

  const selectAll = useCallback(() => {
    setBooks(prev => prev.map(b => ({ ...b, selected: true })));
  }, []);

  const deselectAll = useCallback(() => {
    setBooks(prev => prev.map(b => ({ ...b, selected: false })));
  }, []);

  const startEditing = useCallback((book: Book) => {
    setEditingBookId(book.id);
    setEditingTitle(book.customTitle);
  }, []);

  const saveTitle = useCallback(() => {
    if (editingBookId && editingTitle.trim()) {
      setBooks(prev => prev.map(b => 
        b.id === editingBookId ? { ...b, customTitle: editingTitle.trim() } : b
      ));
    }
    setEditingBookId(null);
    setEditingTitle('');
  }, [editingBookId, editingTitle]);

  const cancelEditing = useCallback(() => {
    setEditingBookId(null);
    setEditingTitle('');
  }, []);

  const downloadSingle = useCallback((book: Book) => {
    const markdown = generateMarkdown(book);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    saveAs(blob, `${sanitizeFilename(book.customTitle)}.md`);
  }, []);

  const downloadSelected = useCallback(async () => {
    if (selectedBooks.length === 0) return;

    if (selectedBooks.length === 1) {
      downloadSingle(selectedBooks[0]);
      return;
    }

    const zip = new JSZip();
    for (const book of selectedBooks) {
      const markdown = generateMarkdown(book);
      zip.file(`${sanitizeFilename(book.customTitle)}.md`, markdown);
    }

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'kindle-highlights.zip');
  }, [selectedBooks, downloadSingle]);

  const clearAll = useCallback(() => {
    setBooks([]);
    setExpandedBookId(null);
    setPreviewBook(null);
  }, []);

  const handleHtmlFile = useCallback((file: File, bookId: string) => {
    if (!file.name.endsWith('.html') && !file.name.endsWith('.htm')) {
      alert('Please upload an HTML file exported from the Kindle app');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const content = e.target?.result as string;
      const htmlResult = parseHtmlExport(content);
      
      setBooks(prev => prev.map(book => {
        if (book.id === bookId) {
          return mergeHtmlHighlights(book, htmlResult);
        }
        return book;
      }));
      
      setHtmlUploadBookId(null);
    };
    reader.readAsText(file);
  }, []);

  const triggerHtmlUpload = useCallback((bookId: string) => {
    setHtmlUploadBookId(bookId);
    htmlInputRef.current?.click();
  }, []);

  return (
    <div className="min-h-screen pb-20">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-paper-100/95 backdrop-blur-sm border-b border-paper-300/60">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-accent/10 rounded-lg">
              <BookOpen className="w-6 h-6 text-accent" />
            </div>
            <div>
              <h1 className="font-serif text-xl font-bold text-ink-900">Kindle Clippings</h1>
              <p className="text-sm text-ink-500">Parse &amp; Export Highlights</p>
            </div>
          </div>
          
          {books.length > 0 && (
            <button
              onClick={clearAll}
              className="btn-secondary text-sm py-2"
            >
              <Trash2 className="w-4 h-4" />
              Clear
            </button>
          )}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        {/* Hidden file inputs - always rendered */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".txt,.html,.htm"
          onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])}
          className="hidden"
        />
        <input
          ref={htmlInputRef}
          type="file"
          accept=".html,.htm"
          onChange={(e) => {
            if (e.target.files?.[0] && htmlUploadBookId) {
              handleHtmlFile(e.target.files[0], htmlUploadBookId);
            }
            e.target.value = '';
          }}
          className="hidden"
        />

        {books.length === 0 ? (
          /* Upload Zone */
          <div
            className={`
              paper-card p-12 border-2 border-dashed 
              transition-all duration-300 cursor-pointer
              ${isDragging ? 'drop-zone-active border-accent' : 'border-paper-400 hover:border-paper-500'}
            `}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onClick={() => fileInputRef.current?.click()}
          >
            
            <div className="flex flex-col items-center text-center">
              <div className={`
                p-6 rounded-full mb-6 transition-all duration-300
                ${isDragging ? 'bg-accent/20 scale-110' : 'bg-paper-200'}
              `}>
                <Upload className={`w-12 h-12 ${isDragging ? 'text-accent' : 'text-ink-400'}`} />
              </div>
              
              <h2 className="font-serif text-2xl font-bold text-ink-800 mb-2">
                Drop your Kindle file here
              </h2>
              <p className="text-ink-500 mb-6 max-w-md">
                Upload <code className="px-1.5 py-0.5 bg-paper-200 rounded text-sm font-mono">My Clippings.txt</code> from your Kindle device
                or an <code className="px-1.5 py-0.5 bg-paper-200 rounded text-sm font-mono">HTML export</code> from the Kindle app
              </p>
              
              <button className="btn-primary">
                <FileText className="w-5 h-5" />
                Browse Files
              </button>
              
              <div className="mt-8 text-sm text-ink-400 space-y-2">
                <p><strong>My Clippings.txt:</strong> Kindle → documents → My Clippings.txt</p>
                <p><strong>HTML Export:</strong> Kindle App → Book → Notebook → Share → Export</p>
              </div>
            </div>
          </div>
        ) : (
          /* Books List */
          <div className="animate-fade-in">
            {/* Stats Bar */}
            <div className="paper-card p-4 mb-6 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-5 h-5 text-accent" />
                  <span className="font-medium">{books.length} book{books.length !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Highlighter className="w-5 h-5 text-ink-400" />
                  <span className="text-ink-600">{totalHighlights} highlight{totalHighlights !== 1 ? 's' : ''}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Check className="w-5 h-5 text-green-600" />
                  <span className="text-ink-600">{selectedBooks.length} selected</span>
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="btn-secondary text-sm py-2"
                >
                  <Upload className="w-4 h-4" />
                  Add More
                </button>
                <div className="flex items-center gap-2">
                <button onClick={selectAll} className="text-sm text-accent hover:underline">
                  Select all
                </button>
                <span className="text-ink-300">|</span>
                <button onClick={deselectAll} className="text-sm text-accent hover:underline">
                  Deselect all
                </button>
                </div>
              </div>
            </div>

            {/* Clipping Limits Warning */}
            {booksWithClippingLimits.length > 0 && (
              <div className="paper-card p-4 mb-6 border-l-4 border-amber-500 bg-amber-50/50">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-semibold text-amber-800">Clipping Limit Detected</h3>
                    <p className="text-sm text-amber-700 mt-1">
                      {booksWithClippingLimits.length === 1 
                        ? `"${booksWithClippingLimits[0].customTitle}" has` 
                        : `${booksWithClippingLimits.length} books have`
                      } highlights that hit Kindle's clipping limit. 
                      To recover these highlights:
                    </p>
                    <ol className="text-sm text-amber-700 mt-2 ml-4 list-decimal space-y-1">
                      <li>Open the Kindle app on iOS</li>
                      <li>Go to the book → tap the notebook icon</li>
                      <li>Tap <strong>Share</strong> → <strong>Export Notebook</strong></li>
                      <li>Choose any citation style (APA, MLA, etc.)</li>
                      <li>Save the HTML file</li>
                      <li>Click the <FileCode className="w-4 h-4 inline mx-1" /> button on the affected book below</li>
                    </ol>
                  </div>
                </div>
              </div>
            )}

            {/* Books Grid */}
            <div className="space-y-3 mb-8">
              {books.map((book, index) => (
                <div
                  key={book.id}
                  className="paper-card overflow-hidden animate-slide-up"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="p-4 flex items-start gap-4">
                    {/* Checkbox */}
                    <input
                      type="checkbox"
                      checked={book.selected}
                      onChange={() => toggleBook(book.id)}
                      className="checkbox-custom mt-1 flex-shrink-0"
                    />
                    
                    {/* Book Info */}
                    <div className="flex-1 min-w-0">
                      {editingBookId === book.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') saveTitle();
                              if (e.key === 'Escape') cancelEditing();
                            }}
                            className="input-field flex-1"
                            autoFocus
                          />
                          <button
                            onClick={saveTitle}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                          >
                            <Check className="w-5 h-5" />
                          </button>
                          <button
                            onClick={cancelEditing}
                            className="p-2 text-ink-400 hover:bg-paper-200 rounded-lg transition-colors"
                          >
                            <X className="w-5 h-5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-start gap-2 group">
                            <h3 className="font-serif text-lg font-semibold text-ink-800 leading-tight">
                              {book.customTitle}
                            </h3>
                            <button
                              onClick={() => startEditing(book)}
                              className="p-1 text-ink-300 hover:text-accent opacity-0 group-hover:opacity-100 transition-all"
                              title="Edit title"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                          </div>
                          <p className="text-sm text-ink-500 mt-0.5">by {book.author}</p>
                          
                          {book.originalTitle !== `${book.customTitle} (${book.author})` && 
                           book.originalTitle !== book.customTitle && (
                            <p className="text-xs text-ink-400 mt-1 font-mono truncate">
                              Original: {book.originalTitle}
                            </p>
                          )}
                        </>
                      )}
                      
                      {/* Stats */}
                      <div className="flex items-center gap-4 mt-2 text-sm text-ink-500 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Highlighter className="w-4 h-4" />
                          {book.highlights.filter(h => h.type === 'highlight').length}
                        </span>
                        {book.highlights.filter(h => h.type === 'note').length > 0 && (
                          <span className="flex items-center gap-1">
                            <StickyNote className="w-4 h-4" />
                            {book.highlights.filter(h => h.type === 'note').length}
                          </span>
                        )}
                        {book.highlights.some(h => h.chapter) && (
                          <span className="flex items-center gap-1 text-accent">
                            <BookOpen className="w-4 h-4" />
                            {new Set(book.highlights.map(h => h.chapter).filter(Boolean)).size} chapters
                          </span>
                        )}
                        {book.hasClippingLimits && (
                          <span className="flex items-center gap-1 text-amber-600">
                            <AlertTriangle className="w-4 h-4" />
                            {book.highlights.filter(h => h.isClippingLimited).length} limited
                          </span>
                        )}
                      </div>
                    </div>
                    
                    {/* Actions */}
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => triggerHtmlUpload(book.id)}
                        className={`p-2 rounded-lg transition-colors ${
                          book.hasClippingLimits 
                            ? 'text-amber-600 hover:bg-amber-50' 
                            : book.highlights.some(h => h.chapter) 
                              ? 'text-accent hover:bg-accent/10'
                              : 'text-ink-400 hover:bg-paper-200 hover:text-ink-600'
                        }`}
                        title={book.hasClippingLimits 
                          ? "Import HTML export to fill missing highlights" 
                          : "Import HTML export to add chapter info"
                        }
                      >
                        <FileCode className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setPreviewBook(previewBook?.id === book.id ? null : book)}
                        className={`p-2 rounded-lg transition-colors ${
                          previewBook?.id === book.id 
                            ? 'bg-accent/10 text-accent' 
                            : 'text-ink-400 hover:bg-paper-200 hover:text-ink-600'
                        }`}
                        title="Preview markdown"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                      <button
                        onClick={() => setExpandedBookId(expandedBookId === book.id ? null : book.id)}
                        className={`p-2 rounded-lg transition-colors ${
                          expandedBookId === book.id 
                            ? 'bg-paper-300 text-ink-700' 
                            : 'text-ink-400 hover:bg-paper-200 hover:text-ink-600'
                        }`}
                        title="View highlights"
                      >
                        {expandedBookId === book.id ? (
                          <ChevronDown className="w-5 h-5" />
                        ) : (
                          <ChevronRight className="w-5 h-5" />
                        )}
                      </button>
                      <button
                        onClick={() => downloadSingle(book)}
                        className="p-2 text-ink-400 hover:bg-paper-200 hover:text-ink-600 rounded-lg transition-colors"
                        title="Download markdown"
                      >
                        <Download className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                  
                  {/* Expanded Highlights */}
                  {expandedBookId === book.id && (
                    <div className="border-t border-paper-300/60 bg-paper-100/50 max-h-96 overflow-y-auto">
                      {(() => {
                        // Group highlights by chapter for display
                        const sortedHighlights = [...book.highlights].sort((a, b) => {
                          const locA = parseInt(a.location.split('-')[0]) || 0;
                          const locB = parseInt(b.location.split('-')[0]) || 0;
                          return locA - locB;
                        });
                        
                        let currentChapter: string | undefined = undefined;
                        const elements: JSX.Element[] = [];
                        
                        sortedHighlights.forEach((highlight, hIndex) => {
                          // Add chapter header if changed
                          if (highlight.chapter && highlight.chapter !== currentChapter) {
                            currentChapter = highlight.chapter;
                            elements.push(
                              <div key={`chapter-${hIndex}`} className="px-6 py-2 bg-paper-200/50 border-b border-paper-300/60 sticky top-0">
                                <span className="text-sm font-semibold text-ink-600">{currentChapter}</span>
                              </div>
                            );
                          }
                          
                          const colorClasses: Record<string, string> = {
                            yellow: 'bg-yellow-100 border-yellow-300',
                            blue: 'bg-blue-50 border-blue-200',
                            pink: 'bg-pink-50 border-pink-200',
                            orange: 'bg-orange-50 border-orange-200',
                            green: 'bg-green-50 border-green-200',
                            aqua: 'bg-cyan-50 border-cyan-200',
                          };
                          
                          const colorDotClasses: Record<string, string> = {
                            yellow: 'bg-yellow-400',
                            blue: 'bg-blue-400',
                            pink: 'bg-pink-400',
                            orange: 'bg-orange-400',
                            green: 'bg-green-500',
                            aqua: 'bg-cyan-400',
                          };
                          
                          elements.push(
                            <div
                              key={highlight.id}
                              className={`px-6 py-4 border-b border-paper-200 last:border-b-0 ${
                                highlight.isClippingLimited ? 'bg-amber-50/30' : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                {highlight.color && (
                                  <span className={`w-3 h-3 rounded-full ${colorDotClasses[highlight.color] || 'bg-gray-400'}`} title={`${highlight.color} highlight`} />
                                )}
                                {highlight.type === 'note' && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                                    <StickyNote className="w-3 h-3" />
                                    Note
                                  </span>
                                )}
                                {highlight.isClippingLimited && (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 bg-amber-100 px-2 py-0.5 rounded">
                                    <AlertTriangle className="w-3 h-3" />
                                    Clipping Limited
                                  </span>
                                )}
                              </div>
                              <p className="text-ink-700 leading-relaxed">
                                {highlight.content || (
                                  highlight.isClippingLimited 
                                    ? <em className="text-amber-600">Content unavailable - import HTML export to recover</em>
                                    : <em className="text-ink-400">Bookmark</em>
                                )}
                              </p>
                              <p className="text-xs text-ink-400 mt-2">
                                {highlight.page && `Page ${highlight.page} • `}
                                Location {highlight.location}
                                {highlight.dateAdded && ` • ${highlight.dateAdded}`}
                              </p>
                            </div>
                          );
                        });
                        
                        return elements;
                      })()}
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Preview Panel */}
            {previewBook && (
              <div className="paper-card mb-8 overflow-hidden animate-scale-in">
                <div className="px-4 py-3 bg-paper-200/50 border-b border-paper-300/60 flex items-center justify-between">
                  <h3 className="font-medium text-ink-700">
                    Markdown Preview: {previewBook.customTitle}
                  </h3>
                  <button
                    onClick={() => setPreviewBook(null)}
                    className="p-1 text-ink-400 hover:text-ink-600 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <pre className="p-4 text-sm font-mono text-ink-700 overflow-x-auto max-h-96 bg-paper-50">
                  {generateMarkdown(previewBook)}
                </pre>
              </div>
            )}

            {/* Download Button */}
            <div className="fixed bottom-0 left-0 right-0 bg-paper-100/95 backdrop-blur-sm border-t border-paper-300/60 p-4">
              <div className="max-w-5xl mx-auto flex items-center justify-between">
                <p className="text-ink-600">
                  {selectedBooks.length === 0 ? (
                    'Select books to export'
                  ) : (
                    <>
                      <strong>{selectedBooks.length}</strong> book{selectedBooks.length !== 1 ? 's' : ''} ready to export
                    </>
                  )}
                </p>
                <button
                  onClick={downloadSelected}
                  disabled={selectedBooks.length === 0}
                  className="btn-primary"
                >
                  {selectedBooks.length > 1 ? (
                    <>
                      <Archive className="w-5 h-5" />
                      Download as ZIP
                    </>
                  ) : (
                    <>
                      <Download className="w-5 h-5" />
                      Download Markdown
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
