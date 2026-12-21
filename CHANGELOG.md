# Changelog

## 1.0.1

### Fixed

- **A type too long for the table no longer runs over the column name.** It is cut with `…` to the
  room the name leaves (as in sakila's `SET('Trailers','Commentaries',…)`); hovering the row shows
  the whole type.

## 1.0.0

Crowfoot is the successor of Midnight ERD, rewritten from scratch.

### Added

- **ERD from a `.sql` file** — *Crowfoot: Show Diagram* from the editor title bar, the editor's
  right-click menu or the Explorer opens the diagram beside the editor; from the Command Palette
  with no `.sql` file open, it lists the workspace's `.sql` files to pick from. It is drawn again
  as you type, without saving.
- **One parser for six databases** — MySQL, MariaDB, PostgreSQL, Oracle, SQLite and SQL Server.
  Reads `CREATE TABLE`, inline and constraint `PRIMARY KEY` / `FOREIGN KEY … REFERENCES`, and
  `ALTER TABLE … ADD PRIMARY KEY / FOREIGN KEY`.
- **Automatic layout** along foreign-key chains, with relation lines that go around tables in
  horizontal and vertical segments.
- **Crow's-foot notation** — many / one, with a circle when the foreign key may be `NULL`.
- **Key icons and colours** — primary keys bold with a key icon, foreign keys in the relation colour,
  and a colour strip per table name prefix in the theme's chart colours.
- **Pan, zoom and fit** — drag the background, zoom with the wheel around the cursor, and the
  diagram fits the panel when it opens; the fit button fits it again.
- **Drag tables** — tables in the way are pushed aside while you drag, and the lines follow.
- **Positions kept** — where you drag tables is remembered per file, across saves and restarts;
  the reset button lays them out afresh.
- **Hover highlight** — hovering a table brings out it, its related tables and their lines, and
  fades the rest.
- **Tooltips** — a column shows its type, `NULL` / `NOT NULL` and comment; a table name shows the
  table's comment.
- **Focus** — click a table to show only it and its neighbours; click the background or press Esc
  to show everything again.
- **Search** — table and column names; non-matching tables fade and matching columns are marked.
  Enter fits the view to the matches.
- **Toolbar** — search box, fit and reset buttons (VS Code's own icons), and the number of tables
  and relations or of matches.
- **Export** — the whole diagram as PNG or SVG, without hover, focus or search marks, and a
  Markdown data dictionary: per table its columns (type, key, `NULL`, comment) and relations.
- **English and Korean** — the toolbar and messages follow VS Code's display language.
