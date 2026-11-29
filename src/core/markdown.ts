/**
 * Markdown → HTML for article bodies. The input is author-controlled repo
 * content committed under src/content/articles (same trust level as
 * src/data/places.json); no user-supplied input is ever rendered here, so the
 * resulting HTML is safe to pass to dangerouslySetInnerHTML.
 */
import { marked, type RendererObject } from 'marked';

function headingId(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

// GFM (tables, autolinks) on; give headings stable ids for anchor links, which
// marked no longer emits by default in v16.
const renderer: RendererObject = {
  heading(token) {
    const inner = this.parser.parseInline(token.tokens);
    const id = headingId(token.text);
    return `<h${token.depth}${id ? ` id="${id}"` : ''}>${inner}</h${token.depth}>\n`;
  },
};

marked.use({ gfm: true, renderer });

export function renderMarkdown(md: string): string {
  return marked.parse(md, { async: false });
}
