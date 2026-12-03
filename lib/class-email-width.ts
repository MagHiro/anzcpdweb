function columnWidth(column: string) {
  return `${column.replace("p", ".")}%`;
}

// Unlayer uses numeric widths in its desktop CSS, inline layout, and Outlook tables.
// Keep the original mobile breakpoint and only make the generated layout fluid.
export function fullWidthClassEmail(html: string) {
  return html
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open: string, css: string, close: string) => {
      const fluidCss = css
        .replace(/(\.u-row\s*\{\s*width:\s*)\d+(?:\.\d+)?px(?=\s*!important)/g, (_, prefix: string) => `${prefix}100%`)
        .replace(/(\.u-row\s+\.u-col-(\d+(?:p\d+)?)\s*\{\s*width:\s*)\d+(?:\.\d+)?px(?=\s*!important)/g,
          (_, prefix: string, column: string) => prefix + columnWidth(column))
        .replace(/(\.u-row\s+\.u-col\s*\{[^}]*?)min-width:\s*320px\s*!important;/g, "$1min-width: 0 !important;");
      return open + fluidCss + close;
    })
    .replace(/(<table role="presentation" style="[^"<>]*?mso-table-lspace:[^"<>]*?)min-width:\s*320px;/g, "$1")
    .replace(/(<div class="u-row(?: [^"]*)?" style="[^"]*?)min-width:\s*320px;\s*max-width:\s*\d+(?:\.\d+)?px;/g, "$1width: 100%;max-width: 100%;")
    .replace(/(<div class="u-col u-col-(\d+(?:p\d+)?)(?: [^"]*)?" style=")max-width:\s*320px;\s*min-width:\s*\d+(?:\.\d+)?px;/g,
      (_, prefix: string, column: string) => `${prefix}width: ${columnWidth(column)};`)
    .replace(/(<!--\[if \(mso\)\|\(IE\)\]><table[^>]*><tr><td[^>]*><table[^>]*\bwidth=")\d+(?=" align="center" style="border-collapse: collapse;")/g,
      (_, prefix: string) => `${prefix}100%`)
    .replace(/(<!--\[if \(mso\)\|\(IE\)\]><td align="center" width=")\d+(" style="width:\s*)\d+(?:\.\d+)?px(?=;[^\n]*<!\[endif\]-->\s*<div class="u-col u-col-(\d+(?:p\d+)?)[" ])/g,
      (_, attribute: string, style: string, column: string) => `${attribute}${columnWidth(column)}${style}${columnWidth(column)}`);
}
