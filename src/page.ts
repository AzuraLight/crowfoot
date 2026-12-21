/**
 * The diagram page, without VS Code: the panel fills it with webview URIs and a
 * Content Security Policy, the README demo (tools/demo) with plain paths.
 * @module
 */

export interface PageParts {
  /** `<meta>` Content-Security-Policy value; none when empty. */
  csp: string;
  /** Nonce the script tag carries; none when empty. */
  nonce: string;
  style: string;
  icons: string;
  script: string;
  /** Extra `<head>` markup, after the stylesheets. */
  head?: string;
  /** Translates an English toolbar text: `vscode.l10n.t` in the panel, as-is in the demo. */
  t: (english: string) => string;
}

/** `s` safe inside an HTML attribute. */
function attr(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Toolbar (search, fit, reset, export, counts), canvas and tooltip, loading `script` last. */
export function pageHtml(p: PageParts): string {
  const csp = p.csp ? `\n  <meta http-equiv="Content-Security-Policy" content="${p.csp}" />` : '';
  const nonce = p.nonce ? ` nonce="${p.nonce}"` : '';
  const t = (english: string) => attr(p.t(english));
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />${csp}
  <link href="${p.style}" rel="stylesheet" />
  <link href="${p.icons}" rel="stylesheet" />${p.head ?? ''}
</head>
<body>
  <div id="toolbar">
    <input id="search" type="text" placeholder="${t('Search tables…')}" aria-label="${t('Search tables…')}" />
    <button id="fit" title="${t('Fit to view')}" aria-label="${t('Fit')}"><i class="codicon codicon-screen-full"></i></button>
    <button id="reset" title="${t('Reset layout')}" aria-label="${t('Reset')}"><i class="codicon codicon-discard"></i></button>
    <button id="export-png" class="text" title="${t('Export PNG')}">PNG</button>
    <button id="export-svg" class="text" title="${t('Export SVG')}">SVG</button>
    <button id="export-md" class="text" title="${t('Export data dictionary (Markdown)')}">MD</button>
    <span id="stats"></span>
  </div>
  <svg id="canvas" xmlns="http://www.w3.org/2000/svg"></svg>
  <div id="tooltip" hidden></div>
  <script${nonce} src="${p.script}"></script>
</body>
</html>`;
}
