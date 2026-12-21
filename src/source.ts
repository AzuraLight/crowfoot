import * as vscode from 'vscode';

/**
 * The `.sql` document to diagram: the one clicked in the Explorer, else the active editor's.
 * Warns and returns undefined when neither is a `.sql` file.
 */
export async function resolveSqlDocument(uri?: vscode.Uri): Promise<vscode.TextDocument | undefined> {
  if (uri) return vscode.workspace.openTextDocument(uri);
  const active = vscode.window.activeTextEditor?.document;
  if (active && (active.languageId === 'sql' || active.fileName.endsWith('.sql'))) return active;
  vscode.window.showWarningMessage(vscode.l10n.t('Open a .sql file first.'));
  return undefined;
}
