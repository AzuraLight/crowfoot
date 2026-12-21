import * as vscode from 'vscode';

/**
 * The `.sql` document to diagram: the one clicked in the Explorer, else the active editor's,
 * else one found in the workspace — opened directly when it is the only one, picked from a
 * list otherwise. Warns and returns undefined when the workspace has none.
 */
export async function resolveSqlDocument(uri?: vscode.Uri): Promise<vscode.TextDocument | undefined> {
  if (uri) return vscode.workspace.openTextDocument(uri);
  const active = vscode.window.activeTextEditor?.document;
  if (active && (active.languageId === 'sql' || active.fileName.endsWith('.sql'))) return active;
  const found = await vscode.workspace.findFiles('**/*.sql', '**/node_modules/**');
  if (found.length === 0) {
    vscode.window.showWarningMessage(vscode.l10n.t('No .sql file found in the workspace.'));
    return undefined;
  }
  if (found.length === 1) return vscode.workspace.openTextDocument(found[0]);
  const pick = await vscode.window.showQuickPick(
    found.map((f) => ({ label: vscode.workspace.asRelativePath(f), uri: f })),
    { placeHolder: vscode.l10n.t('Select a .sql file to diagram') },
  );
  return pick ? vscode.workspace.openTextDocument(pick.uri) : undefined;
}
