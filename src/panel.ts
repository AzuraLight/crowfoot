import * as vscode from 'vscode';
import { pageHtml } from './page.ts';
import { parse } from './parser/parse.ts';

/**
 * Opens a diagram panel beside the editor for `doc`. The webview asks for the
 * schema with a `ready` message; it is sent again whenever `doc` is saved,
 * together with the table positions last stored by a `saveLayout` message
 * (forgotten on `clearLayout`).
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
    });
  const saved = vscode.workspace.onDidSaveTextDocument((d) => {
    if (d.uri.toString() === doc.uri.toString()) send();
  });
  panel.onDidDispose(() => saved.dispose());
  panel.webview.onDidReceiveMessage((msg) => {
    if (msg?.type === 'ready') send();
    else if (msg?.type === 'saveLayout') context.globalState.update(layoutKey, msg.layout);
    else if (msg?.type === 'clearLayout') context.globalState.update(layoutKey, undefined);
  });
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
      `font-src ${webview.cspSource}`,
      `style-src ${webview.cspSource}`,
      `script-src 'nonce-${nonce}'`,
    ].join('; '),
    nonce,
    style: uri(media, 'style.css'),
    icons: uri(codicons, 'codicon.css'),
    script: uri(media, 'webview.js'),
  });
}

function makeNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 32; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}
