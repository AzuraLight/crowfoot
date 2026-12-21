import * as vscode from 'vscode';
import { dataDictionary } from './markdown.ts';
import { pageHtml } from './page.ts';
import { parse } from './parser/parse.ts';

/**
 * Opens a diagram panel beside the editor for `doc`. The webview asks for the
 * schema with a `ready` message; it is sent again 300 ms after `doc` changes,
 * together with the table positions last stored by a `saveLayout` message
 * (forgotten on `clearLayout`) and the translated count texts.
 */
export function openPanel(context: vscode.ExtensionContext, doc: vscode.TextDocument) {
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const codicons = vscode.Uri.joinPath(context.extensionUri, 'node_modules', '@vscode/codicons', 'dist');
  const panel = vscode.window.createWebviewPanel(
    'crowfoot',
    `Crowfoot: ${fileName(doc.uri)}`,
    vscode.ViewColumn.Beside,
    { enableScripts: true, localResourceRoots: [media, codicons] },
  );
  // The codicon `type-hierarchy` in VS Code's default icon colours.
  panel.iconPath = {
    light: vscode.Uri.joinPath(media, 'tab-light.svg'),
    dark: vscode.Uri.joinPath(media, 'tab-dark.svg'),
  };
  panel.webview.html = html(panel.webview, media, codicons);

  // Table positions the user dragged to, per file, kept across sessions.
  const layoutKey = `layout:${doc.uri.toString()}`;
  const send = () =>
    panel.webview.postMessage({
      type: 'schema',
      schema: parse(doc.getText()),
      layout: context.globalState.get(layoutKey),
      strings: {
        stats: vscode.l10n.t('{0} tables · {1} relations'),
        matches: vscode.l10n.t('{0} / {1} matched'),
      },
    });
  // Like VS Code's Markdown preview: the first edit starts a 300 ms timer and
  // edits made before it fires are sent with it.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const changed = vscode.workspace.onDidChangeTextDocument((e) => {
    if (e.document.uri.toString() !== doc.uri.toString() || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      send();
    }, 300);
  });
  panel.onDidDispose(() => {
    clearTimeout(timer);
    changed.dispose();
  });
  panel.webview.onDidReceiveMessage((msg) => {
    if (msg?.type === 'ready') send();
    else if (msg?.type === 'saveLayout') context.globalState.update(layoutKey, msg.layout);
    else if (msg?.type === 'clearLayout') context.globalState.update(layoutKey, undefined);
    else if (msg?.type === 'export') {
      const data = msg.format === 'md' ? dataDictionary(parse(doc.getText()), fileName(doc.uri)) : msg.data;
      saveExport(doc.uri, msg.format, data);
    }
  });
}

/**
 * Asks where to save, starting next to `source` with its name, then writes `data`:
 * a `data:image/png;base64,` URL for `png`, text for `svg` and `md`.
 */
async function saveExport(source: vscode.Uri, format: 'png' | 'svg' | 'md', data: string) {
  const name = fileName(source).replace(/\.sql$/i, '');
  const dir = source.with({ path: source.path.replace(/[^/]+$/, '') });
  const target = await vscode.window.showSaveDialog({
    defaultUri: vscode.Uri.joinPath(dir, `${name}.${format}`),
    filters: { [format.toUpperCase()]: [format] },
  });
  if (!target) return;
  const bytes =
    format === 'png'
      ? Buffer.from(data.replace(/^data:image\/png;base64,/, ''), 'base64')
      : Buffer.from(data, 'utf8');
  await vscode.workspace.fs.writeFile(target, bytes);
  vscode.window.showInformationMessage(vscode.l10n.t('Exported to {0}', vscode.workspace.asRelativePath(target)));
}

function fileName(uri: vscode.Uri): string {
  return uri.path.slice(uri.path.lastIndexOf('/') + 1);
}

/**
 * Webview page: loads only `media/style.css`, `media/webview.js` (nonce-checked)
 * and VS Code's icon font, codicons.
 */
function html(webview: vscode.Webview, media: vscode.Uri, codicons: vscode.Uri): string {
  const nonce = makeNonce();
  const uri = (base: vscode.Uri, file: string) => webview.asWebviewUri(vscode.Uri.joinPath(base, file)).toString();
  return pageHtml({
    csp: [
      `default-src 'none'`,
      // PNG export draws the diagram's SVG from a data: URL onto a canvas
      `img-src data:`,
      `font-src ${webview.cspSource}`,
      `style-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
    ].join('; '),
    nonce,
    style: uri(media, 'style.css'),
    icons: uri(codicons, 'codicon.css'),
    script: uri(media, 'webview.js'),
    t: (english) => vscode.l10n.t(english),
  });
}

function makeNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 32; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}
