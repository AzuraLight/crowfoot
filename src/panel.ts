import * as vscode from 'vscode';
import { parse } from './parser/parse.ts';

/**
 * Opens a diagram panel beside the editor for `doc`. The webview asks for the
 * schema with a `ready` message; it is sent again whenever `doc` is saved.
 */
export function openPanel(context: vscode.ExtensionContext, doc: vscode.TextDocument) {
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  const panel = vscode.window.createWebviewPanel(
    'crowfoot',
    `Crowfoot: ${fileName(doc.uri)}`,
    vscode.ViewColumn.Beside,
    { enableScripts: true, localResourceRoots: [media] },
  );
  panel.webview.html = html(panel.webview, media);

  const send = () => panel.webview.postMessage({ type: 'schema', schema: parse(doc.getText()) });
  const saved = vscode.workspace.onDidSaveTextDocument((d) => {
    if (d.uri.toString() === doc.uri.toString()) send();
  });
  panel.onDidDispose(() => saved.dispose());
  panel.webview.onDidReceiveMessage((msg) => {
    if (msg?.type === 'ready') send();
  });
}

function fileName(uri: vscode.Uri): string {
  return uri.path.slice(uri.path.lastIndexOf('/') + 1);
}

/** Webview page: loads only `media/style.css` and `media/webview.js` (nonce-checked). */
function html(webview: vscode.Webview, media: vscode.Uri): string {
  const nonce = makeNonce();
  const script = webview.asWebviewUri(vscode.Uri.joinPath(media, 'webview.js'));
  const style = webview.asWebviewUri(vscode.Uri.joinPath(media, 'style.css'));
  const csp = [`default-src 'none'`, `style-src ${webview.cspSource}`, `script-src 'nonce-${nonce}'`].join('; ');
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="${csp}" />
  <link href="${style}" rel="stylesheet" />
</head>
<body>
  <svg id="canvas" xmlns="http://www.w3.org/2000/svg"></svg>
  <script nonce="${nonce}" src="${script}"></script>
</body>
</html>`;
}

function makeNonce(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let s = '';
  for (let i = 0; i < 32; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return s;
}
