# Crowfoot

An ERD from your `.sql` file, right in VS Code — **free, MIT, no account, no telemetry**.

Open a file of `CREATE TABLE` statements and Crowfoot draws its tables and relations in crow's-foot notation. No database connection: it reads the SQL text.

## Why Crowfoot

- **Reads the file you already have.** A schema dump or migration file is enough; nothing to connect to.
- **One parser for six databases.** MySQL, MariaDB, PostgreSQL, Oracle, SQLite and SQL Server, without picking one.
- **MIT licensed.** Use it, fork it, ship it.
- **No telemetry, no account.** Opens and works.

## Features

### Diagram

- **Automatic layout** — tables are placed in columns along their foreign-key chains, so a table sits to the right of the tables it refers to.
- **Relation lines that go around tables** — horizontal and vertical segments that keep clear of every table, with few bends. Lines that share a stretch are spread apart.
- **Crow's-foot ends** — a foot for "many", a bar for "one", and a circle when the foreign key may be `NULL`. The parent end is always "one"; the child end is "one" only when its foreign key is the whole primary key.
- **Primary and foreign keys at a glance** — primary-key columns have a key icon and a bold name; foreign-key columns are in the relation colour.
- **Colour by name prefix** — tables that share a prefix (`order_…`, `user_…`) get the same colour strip.
- **Refreshes on save** — save the `.sql` file and the diagram is drawn again.

### Moving around

- **Pan** by dragging the background; **zoom** with the wheel, around the cursor (20 % to 250 %).
- **Fits the panel** when it opens.
- **Drag a table** to move it. Tables in its way are pushed aside while you drag and go back to their places when you move on; the lines follow.

### What it reads

- `CREATE TABLE` with columns, `PRIMARY KEY` and `FOREIGN KEY … REFERENCES` (inline or as constraints).
- `ALTER TABLE … ADD PRIMARY KEY / FOREIGN KEY`.
- Quoted names in `` ` ``, `"` and `[ ]`, and schema-qualified names (`public.order_items`).
- `--` and `/* */` comments are skipped.
- A reference to a table that is not in the file is left out.

## Getting started

1. Open a `.sql` file.
2. Click **Show Diagram** in the editor title bar, or right-click the file in the editor or the Explorer → **Crowfoot: Show Diagram**.

## Commands

| Command | What it does |
|---|---|
| `Crowfoot: Show Diagram` | Opens the diagram of the current (or right-clicked) `.sql` file beside the editor. |

## Requirements

- VS Code 1.85+

## Limitations

- Table positions you set by dragging are not kept: saving the file or reopening the diagram lays the tables out again.
- A diagram shows one file; tables split over several files are not combined.

## Contributing

```bash
git clone https://github.com/AzuraLight/crowfoot
cd crowfoot
npm install
npm run compile
npm test

# Run the extension in a development window
code --extensionDevelopmentPath="$PWD" "$PWD"
```

Bug reports and PRs welcome at [github.com/AzuraLight/crowfoot/issues](https://github.com/AzuraLight/crowfoot/issues).

## License

[MIT](LICENSE) © AzuraLight
