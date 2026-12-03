function columnWidth(column: string) {
  return `${column.replace("p", ".")}%`;
}

export function classEmailWidthPercentage(width: unknown) {
  if (typeof width !== "string" || !/^\d+(?:\.\d+)?%$/.test(width)) return undefined;
  const percentage = Number.parseFloat(width);
  return percentage >= 1 && percentage <= 100 ? percentage : undefined;
}

// Unlayer uses numeric widths in its desktop CSS, inline layout, and Outlook tables.
// For native percentage widths it also mistakes the percentage for pixels when
// calculating the stacking breakpoint. Use a normal email breakpoint in that case.
export function fluidClassEmail(html: string, percentage?: number) {
  const width = `${percentage ?? 100}%`;
  return html
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (_, open: string, css: string, close: string) => {
      const responsiveCss = percentage === undefined ? css : css.replace(
        /(@media only screen and \((min|max)-width: )\d+px(\)\s*\{\s*\.u-row\b)/g,
        (_, prefix: string, bound: string, suffix: string) => `${prefix}${bound === "min" ? 621 : 620}px${suffix}`,
      );
      const fluidCss = responsiveCss
        .replace(/(\.u-row\s*\{\s*width:\s*)(?:\d+(?:\.\d+)?px|100%)(?=\s*!important)/g, (_, prefix: string) => prefix + width)
        .replace(/(\.u-row\s+\.u-col-(\d+(?:p\d+)?)\s*\{\s*width:\s*)\d+(?:\.\d+)?px(?=\s*!important)/g,
          (_, prefix: string, column: string) => prefix + columnWidth(column))
        .replace(/(\.u-row\s+\.u-col\s*\{[^}]*?)min-width:\s*320px\s*!important;/g, "$1min-width: 0 !important;");
      return open + fluidCss + close;
    })
    .replace(/(<table role="presentation" style="[^"<>]*?mso-table-lspace:[^"<>]*?)min-width:\s*320px;/g, "$1")
    .replace(/(<div class="u-row(?: [^"]*)?" style="[^"]*?)min-width:\s*320px;\s*max-width:\s*\d+(?:\.\d+)?(?:px|%);/g,
      (_, prefix: string) => `${prefix}width: ${width};max-width: 100%;`)
    .replace(/(<div class="u-col u-col-(\d+(?:p\d+)?)(?: [^"]*)?" style=")max-width:\s*320px;\s*min-width:\s*\d+(?:\.\d+)?px;/g,
      (_, prefix: string, column: string) => `${prefix}width: ${columnWidth(column)};`)
    .replace(/(<!--\[if \(mso\)\|\(IE\)\]><table[^>]*><tr><td[^>]*><table[^>]*\bwidth=")\d+(?=" align="(?:center|left|right)" style="border-collapse: collapse;")/g,
      (_, prefix: string) => prefix + width)
    .replace(/(<!--\[if \(mso\)\|\(IE\)\]><td align="center" width=")\d+(" style="width:\s*)\d+(?:\.\d+)?px(?=;[^\n]*<!\[endif\]-->\s*<div class="u-col u-col-(\d+(?:p\d+)?)[" ])/g,
      (_, attribute: string, style: string, column: string) => `${attribute}${columnWidth(column)}${style}${columnWidth(column)}`);
}
