import * as vscode from 'vscode';
import { openPanel } from './panel.ts';
import { resolveSqlDocument } from './source.ts';

/** Registers `crowfoot.open`, which opens a diagram for a `.sql` file. */
export function activate(context: vscode.ExtensionContext) {
  context.subscriptions.push(
    vscode.commands.registerCommand('crowfoot.open', async (uri?: vscode.Uri) => {
      const doc = await resolveSqlDocument(uri);
      if (doc) openPanel(context, doc);
    }),
  );
}

export function deactivate() {}
