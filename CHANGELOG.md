# Changelog

## Unreleased

Crowfoot is the successor of Midnight ERD, rewritten from scratch.

### Added

- **ERD from a `.sql` file** — *Crowfoot: Show Diagram* from the editor title bar, the editor's
  right-click menu or the Explorer opens the diagram beside the editor. It is drawn again each time
  the file is saved.
- **One parser for six databases** — MySQL, MariaDB, PostgreSQL, Oracle, SQLite and SQL Server.
  Reads `CREATE TABLE`, inline and constraint `PRIMARY KEY` / `FOREIGN KEY … REFERENCES`, and
  `ALTER TABLE … ADD PRIMARY KEY / FOREIGN KEY`.
- **Automatic layout** along foreign-key chains, with relation lines that go around tables in
  horizontal and vertical segments.
- **Crow's-foot notation** — many / one, with a circle when the foreign key may be `NULL`.
- **Key icons and colours** — primary keys bold with a key icon, foreign keys in the relation colour,
  and a colour strip per table name prefix.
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
