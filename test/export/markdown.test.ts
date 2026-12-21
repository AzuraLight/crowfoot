import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dataDictionary } from '../../src/markdown.ts';
import { parse } from '../../src/parser/parse.ts';

test('a table: comment, columns with key, NULL and comment, then the relations it starts', () => {
  const schema = parse(`
    CREATE TABLE users (id INT PRIMARY KEY) COMMENT='People';
    CREATE TABLE orders (
      id INT NOT NULL,
      user_id INT REFERENCES users(id) COMMENT 'Who ordered',
      PRIMARY KEY (id)
    );`);
  assert.equal(
    dataDictionary(schema, 'shop.sql'),
    [
      '# shop.sql — Data Dictionary',
      '',
      '> 2 tables · 1 relations',
      '',
      '## users',
      '',
      'People',
      '',
      '| Column | Type | Key | Null | Comment |',
      '|---|---|---|---|---|',
      '| id | INT | PK | NO |  |',
      '',
      '## orders',
      '',
      '| Column | Type | Key | Null | Comment |',
      '|---|---|---|---|---|',
      '| id | INT | PK | NO |  |',
      '| user_id | INT | FK | YES | Who ordered |',
      '',
      '**Relations**',
      '',
      '- `user_id` → `users` (`id`)',
      '',
    ].join('\n'),
  );
});

test('a key column that is also a foreign key, and cells that would break the table', () => {
  const schema = {
    tables: [
      { name: 'a', columns: [{ name: 'id', type: 'INT', pk: true, fk: true, nullable: false, comment: 'x | y\nz' }] },
    ],
    refs: [],
  };
  assert.match(dataDictionary(schema, 'f'), /^\| id \| INT \| PK,FK \| NO \| x \\\| y z \|$/m);
});

test('no tables: only the heading and the counts', () => {
  assert.equal(dataDictionary({ tables: [], refs: [] }, 't'), '# t — Data Dictionary\n\n> 0 tables · 0 relations\n');
});

test('a table without columns still gets its column header row', () => {
  assert.equal(
    dataDictionary({ tables: [{ name: 'a', columns: [] }], refs: [] }, 't'),
    [
      '# t — Data Dictionary', '', '> 1 tables · 0 relations', '',
      '## a', '', '| Column | Type | Key | Null | Comment |', '|---|---|---|---|---|', '',
    ].join('\n'),
  );
});

test('a CRLF table comment, a column without a type, and a two-column foreign key', () => {
  const md = dataDictionary(
    {
      tables: [
        {
          name: 'line',
          comment: 'first\r\nsecond',
          columns: [
            { name: 'order_id', type: '', pk: true, fk: true, nullable: false },
            { name: 'n', type: 'INT', pk: true, fk: true, nullable: false },
          ],
        },
      ],
      refs: [{ fromTable: 'line', fromCols: ['order_id', 'n'], toTable: 'item', toCols: ['order_id', 'n'] }],
    },
    't',
  );
  assert.match(md, /^first second$/m);
  assert.match(md, /^\| order_id \|  \| PK,FK \| NO \|  \|$/m);
  assert.match(md, /^- `order_id, n` → `item` \(`order_id, n`\)$/m);
});
