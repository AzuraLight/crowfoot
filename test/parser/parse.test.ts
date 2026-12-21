import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../../src/parser/parse.ts';
import type { Column } from '../../src/parser/model.ts';

function col(name: string, type: string, extra: Partial<Column> = {}): Column {
  return { name, type, pk: false, fk: false, nullable: true, ...extra };
}

test('MySQL: inline comment, table option comment, CONSTRAINT … FOREIGN KEY, KEY/UNIQUE skipped', () => {
  const s = parse(`
    CREATE TABLE \`users\` (
      \`id\` int unsigned NOT NULL AUTO_INCREMENT COMMENT '사용자 ID',
      \`email\` varchar(255) NOT NULL,
      PRIMARY KEY (\`id\`),
      UNIQUE KEY \`uk_email\` (\`email\`)
    ) ENGINE=InnoDB COMMENT='사용자';
    CREATE TABLE \`orders\` (
      \`id\` int NOT NULL,
      \`user_id\` int unsigned DEFAULT NULL,
      PRIMARY KEY (\`id\`),
      KEY \`idx_user\` (\`user_id\`),
      CONSTRAINT \`fk_user\` FOREIGN KEY (\`user_id\`) REFERENCES \`users\` (\`id\`) ON DELETE CASCADE
    );`);
  assert.deepEqual(s.tables, [
    {
      name: 'users',
      comment: '사용자',
      columns: [
        col('id', 'int unsigned', { pk: true, nullable: false, comment: '사용자 ID' }),
        col('email', 'varchar(255)', { nullable: false }),
      ],
    },
    {
      name: 'orders',
      columns: [
        col('id', 'int', { pk: true, nullable: false }),
        col('user_id', 'int unsigned', { fk: true }),
      ],
    },
  ]);
  assert.deepEqual(s.refs, [{ fromTable: 'orders', fromCols: ['user_id'], toTable: 'users', toCols: ['id'] }]);
});

test('MariaDB: ALTER TABLE … ADD FOREIGN KEY and ALTER TABLE … COMMENT =', () => {
  const s = parse(`
    CREATE TABLE \`posts\` (\`id\` bigint PRIMARY KEY, \`author_id\` bigint NOT NULL);
    CREATE TABLE \`authors\` (\`id\` bigint PRIMARY KEY);
    ALTER TABLE \`posts\` ADD FOREIGN KEY (\`author_id\`) REFERENCES \`authors\` (\`id\`);
    ALTER TABLE \`posts\` COMMENT = '글';`);
  assert.equal(s.tables[0].comment, '글');
  assert.deepEqual(s.tables[0].columns[1], col('author_id', 'bigint', { fk: true, nullable: false }));
  assert.deepEqual(s.refs, [{ fromTable: 'posts', fromCols: ['author_id'], toTable: 'authors', toCols: ['id'] }]);
});

test('PostgreSQL: schema prefix, quoted names, multi-word and array types, ALTER TABLE ONLY, COMMENT ON', () => {
  const s = parse(`
    CREATE TABLE public.customer (
        id integer NOT NULL,
        "Full Name" character varying(100),
        created_at timestamp with time zone DEFAULT now(),
        scores double precision[]
    );
    CREATE TABLE public.invoice (
        id integer NOT NULL,
        customer_id integer
    );
    ALTER TABLE ONLY public.customer ADD CONSTRAINT customer_pkey PRIMARY KEY (id);
    ALTER TABLE ONLY public.invoice
        ADD CONSTRAINT invoice_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.customer(id);
    COMMENT ON TABLE public.customer IS '고객';
    COMMENT ON COLUMN public.customer."Full Name" IS 'Customer''s name';`);
  assert.deepEqual(s.tables[0], {
    name: 'customer',
    comment: '고객',
    columns: [
      col('id', 'integer', { pk: true, nullable: false }),
      col('Full Name', 'character varying(100)', { comment: "Customer's name" }),
      col('created_at', 'timestamp with time zone'),
      col('scores', 'double precision[]'),
    ],
  });
  assert.deepEqual(s.refs, [{ fromTable: 'invoice', fromCols: ['customer_id'], toTable: 'customer', toCols: ['id'] }]);
});

test('Oracle: inline CONSTRAINT … PRIMARY KEY, REFERENCES without columns points at the PK, COMMENT ON COLUMN', () => {
  const s = parse(`
    CREATE TABLE hr.departments (
      department_id NUMBER(4) CONSTRAINT dept_id_pk PRIMARY KEY,
      department_name VARCHAR2(30) NOT NULL
    );
    CREATE TABLE hr.employees (
      employee_id NUMBER(6),
      department_id NUMBER(4) CONSTRAINT emp_dept_fk REFERENCES hr.departments,
      hire_date TIMESTAMP WITH TIME ZONE,
      CONSTRAINT emp_pk PRIMARY KEY (employee_id)
    );
    COMMENT ON COLUMN hr.employees.hire_date IS '입사일';`);
  assert.deepEqual(s.tables[1].columns, [
    col('employee_id', 'NUMBER(6)', { pk: true, nullable: false }),
    col('department_id', 'NUMBER(4)', { fk: true }),
    col('hire_date', 'TIMESTAMP WITH TIME ZONE', { comment: '입사일' }),
  ]);
  assert.deepEqual(s.refs, [
    { fromTable: 'employees', fromCols: ['department_id'], toTable: 'departments', toCols: ['department_id'] },
  ]);
});

test('SQLite: IF NOT EXISTS, [bracket] names, column without a type', () => {
  const s = parse(`
    CREATE TABLE IF NOT EXISTS "artist" (
      artistid INTEGER PRIMARY KEY AUTOINCREMENT,
      artistname TEXT
    );
    CREATE TABLE track (
      trackid INTEGER,
      trackartist INTEGER REFERENCES [artist](artistid),
      note
    );`);
  assert.deepEqual(s.tables[0].columns[0], col('artistid', 'INTEGER', { pk: true, nullable: false }));
  assert.deepEqual(s.tables[1].columns[2], col('note', ''));
  assert.deepEqual(s.refs, [{ fromTable: 'track', fromCols: ['trackartist'], toTable: 'artist', toCols: ['artistid'] }]);
});

test('SQL Server: [dbo].[name], PRIMARY KEY CLUSTERED, GO separators, WITH CHECK ADD CONSTRAINT … FOREIGN KEY', () => {
  const s = parse(`
    CREATE TABLE [dbo].[Customers](
      [CustomerID] [int] IDENTITY(1,1) NOT NULL,
      [Name] [nvarchar](50) NULL,
      CONSTRAINT [PK_Customers] PRIMARY KEY CLUSTERED ([CustomerID] ASC)
    )
    GO
    CREATE TABLE [dbo].[Orders](
      [OrderID] [int] NOT NULL,
      [CustomerID] [int] NULL
    )
    GO
    ALTER TABLE [dbo].[Orders] WITH CHECK ADD CONSTRAINT [FK_Orders_Customers] FOREIGN KEY([CustomerID])
    REFERENCES [dbo].[Customers] ([CustomerID])
    GO`);
  assert.deepEqual(s.tables[0].columns, [
    col('CustomerID', 'int', { pk: true, nullable: false }),
    col('Name', 'nvarchar(50)'),
  ]);
  assert.deepEqual(s.refs, [{ fromTable: 'Orders', fromCols: ['CustomerID'], toTable: 'Customers', toCols: ['CustomerID'] }]);
});

test('comments and strings never read as SQL', () => {
  const s = parse(`
    -- CREATE TABLE ghost1 (a int);
    /* CREATE TABLE ghost2 (a int); */
    CREATE TABLE t (
      a varchar(10) DEFAULT 'x, (y', -- , b int
      b int /* , c int */
    );`);
  assert.deepEqual(s.tables, [{ name: 't', columns: [col('a', 'varchar(10)'), col('b', 'int')] }]);
});

test('types: quoted type names unquoted, no space before (, array marks kept (Northwind, pagila)', () => {
  const s = parse(`
CREATE TABLE "Orders" (
	"OrderID" "int" IDENTITY (1, 1) NOT NULL ,
	"CustomerID" nchar (5) NULL ,
	"Freight" "money" NULL CONSTRAINT "DF_Orders_Freight" DEFAULT (0),
	special_features text[],
	grid integer[3]
);`);
  assert.deepEqual(s.tables[0].columns.map((c) => c.type), ['int', 'nchar(5)', 'money', 'text[]', 'integer[3]']);
});

test('temporary tables in a MySQL procedure (sakila) or a PostgreSQL function (pagila) are not tables', () => {
  const s = parse(`
DELIMITER //
CREATE PROCEDURE rewards_report (IN min_monthly_purchases TINYINT UNSIGNED)
BEGIN
    CREATE TEMPORARY TABLE tmpCustomer (customer_id SMALLINT UNSIGNED NOT NULL PRIMARY KEY);
    DROP TABLE tmpCustomer;
END //
DELIMITER ;
CREATE FUNCTION public.rewards_report(min_monthly_purchases integer) RETURNS SETOF public.customer
    AS $_$
BEGIN
    CREATE TEMP TABLE tmpCustomer (customer_id INTEGER NOT NULL PRIMARY KEY);
END
$_$;
CREATE TABLE customer (customer_id int PRIMARY KEY);`);
  assert.deepEqual(s.tables.map((t) => t.name), ['customer']);
});

test('references to tables not in the file are dropped; names match case-insensitively', () => {
  const s = parse(`
    CREATE TABLE Parent (ID int PRIMARY KEY);
    CREATE TABLE child (
      parent_id int REFERENCES parent (id),
      other_id int REFERENCES elsewhere (id)
    );`);
  assert.deepEqual(s.refs, [{ fromTable: 'child', fromCols: ['parent_id'], toTable: 'Parent', toCols: ['ID'] }]);
});
