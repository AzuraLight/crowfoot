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
  diagram fits the panel when it opens.
- **Drag tables** — tables in the way are pushed aside while you drag, and the lines follow.
