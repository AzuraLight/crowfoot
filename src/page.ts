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
}

/** Toolbar (search, fit, reset, counts), canvas and tooltip, loading `script` last. */
export function pageHtml(p: PageParts): string {
  const csp = p.csp ? `\n  <meta http-equiv="Content-Security-Policy" content="${p.csp}" />` : '';
  const nonce = p.nonce ? ` nonce="${p.nonce}"` : '';
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />${csp}
  <link href="${p.style}" rel="stylesheet" />
  <link href="${p.icons}" rel="stylesheet" />${p.head ?? ''}
</head>
<body>
  <div id="toolbar">
    <input id="search" type="text" placeholder="Search tables…" aria-label="Search tables…" />
    <button id="fit" title="Fit to view" aria-label="Fit"><i class="codicon codicon-screen-full"></i></button>
    <button id="reset" title="Reset layout" aria-label="Reset"><i class="codicon codicon-discard"></i></button>
    <span id="stats"></span>
  </div>
  <svg id="canvas" xmlns="http://www.w3.org/2000/svg"></svg>
  <div id="tooltip" hidden></div>
  <script${nonce} src="${p.script}"></script>
</body>
</html>`;
}
