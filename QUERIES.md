# Common ClickHouse Commands & Queries

## Database Operations

```sql
-- List all databases
SHOW DATABASES;

-- Create a database
CREATE DATABASE my_database;

-- Use a database
USE my_database;

-- Drop a database
DROP DATABASE my_database;
```

## Table Operations

```sql
-- List tables in current database
SHOW TABLES;

-- Show table schema
DESCRIBE TABLE my_table;

-- Show CREATE statement
SHOW CREATE TABLE my_table;

-- Create a table
CREATE TABLE my_table (
    id UInt64,
    name String,
    value Float64,
    created_at DateTime DEFAULT now()
) ENGINE = MergeTree()
ORDER BY id;

-- Create a table with a partition
CREATE TABLE events (
    event_id UInt64,
    event_type String,
    payload String,
    created_at DateTime
) ENGINE = MergeTree()
PARTITION BY toYYYYMM(created_at)
ORDER BY (event_type, created_at);

-- Drop a table
DROP TABLE my_table;

-- Rename a table
RENAME TABLE my_table TO my_new_table;

-- Truncate a table
TRUNCATE TABLE my_table;
```

## Inserting Data

```sql
-- Insert single row
INSERT INTO my_table (id, name, value) VALUES (1, 'alice', 3.14);

-- Insert multiple rows
INSERT INTO my_table (id, name, value) VALUES
    (2, 'bob', 2.71),
    (3, 'charlie', 1.41);

-- Insert from a SELECT
INSERT INTO my_table SELECT * FROM other_table;
```

## Querying Data

```sql
-- Basic select
SELECT * FROM my_table LIMIT 10;

-- Filtering
SELECT * FROM my_table WHERE value > 2.0;

-- Aggregation
SELECT
    name,
    count() AS cnt,
    avg(value) AS avg_value,
    min(value) AS min_value,
    max(value) AS max_value
FROM my_table
GROUP BY name
ORDER BY cnt DESC;

-- Date filtering
SELECT * FROM events
WHERE created_at >= '2025-01-01'
  AND created_at < '2025-02-01';

-- Sampling (approximate fast queries on large tables)
SELECT avg(value) FROM my_table SAMPLE 0.1;
```

## String Functions

```sql
SELECT
    lower('Hello'),                    -- 'hello'
    upper('Hello'),                    -- 'HELLO'
    length('Hello'),                   -- 5
    substring('Hello', 1, 3),          -- 'Hel'
    concat('Hello', ' ', 'World'),     -- 'Hello World'
    replaceAll('aabba', 'a', 'x'),     -- 'xxbbx'
    splitByChar(',', 'a,b,c');         -- ['a','b','c']
```

## Date/Time Functions

```sql
SELECT
    now(),                             -- current datetime
    today(),                           -- current date
    toDate('2025-06-15'),
    toDateTime('2025-06-15 12:30:00'),
    toYYYYMM(now()),                   -- 202506
    toStartOfMonth(now()),
    toStartOfWeek(now()),
    dateDiff('day', yesterday(), today()),
    formatDateTime(now(), '%Y-%m-%d %H:%M:%S');
```

## Array Functions

```sql
SELECT
    array(1, 2, 3),                    -- [1, 2, 3]
    arrayJoin([1, 2, 3]) AS x,        -- expands into 3 rows
    arrayMap(x -> x * 2, [1, 2, 3]),  -- [2, 4, 6]
    arrayFilter(x -> x > 1, [1, 2, 3]), -- [2, 3]
    arrayDistinct([1, 1, 2, 3]),       -- [1, 2, 3]
    length([1, 2, 3]);                 -- 3
```

## System & Monitoring

```sql
-- Current running queries
SELECT query_id, user, query, elapsed
FROM system.processes;

-- Kill a running query
KILL QUERY WHERE query_id = 'my_query_id';

-- Recent query log (completed queries)
SELECT
    query,
    type,
    event_time,
    query_duration_ms,
    read_rows,
    read_bytes,
    memory_usage
FROM system.query_log
ORDER BY event_time DESC
LIMIT 20;

-- Table sizes
SELECT
    database,
    table,
    formatReadableSize(sum(bytes_on_disk)) AS size,
    sum(rows) AS total_rows,
    count() AS part_count
FROM system.parts
WHERE active
GROUP BY database, table
ORDER BY sum(bytes_on_disk) DESC;

-- Disk usage
SELECT
    name,
    path,
    formatReadableSize(free_space) AS free,
    formatReadableSize(total_space) AS total
FROM system.disks;

-- Check server version
SELECT version();
```

## User Management

```sql
-- Create a user
CREATE USER my_user IDENTIFIED BY 'password123';

-- Grant privileges
GRANT SELECT ON my_database.* TO my_user;
GRANT INSERT, SELECT ON my_database.my_table TO my_user;
GRANT ALL ON *.* TO my_user;

-- Show grants
SHOW GRANTS FOR my_user;

-- List users
SHOW USERS;

-- Drop a user
DROP USER my_user;
```

## Useful Table Engines

| Engine | Use Case |
|---|---|
| `MergeTree` | Default for most workloads; supports sorting, partitioning, indexing |
| `ReplacingMergeTree` | Deduplicates rows by ORDER BY key on merge |
| `SummingMergeTree` | Automatically sums numeric columns on merge |
| `AggregatingMergeTree` | Pre-aggregates data using aggregate function states |
| `CollapsingMergeTree` | Handles row-level updates/deletes via sign column |
| `Memory` | In-memory, lost on restart; good for temp tables |
| `URL` | Reads from a remote HTTP endpoint |
| `File` | Reads from a local file (CSV, JSON, Parquet, etc.) |

## Importing Data

```sql
-- Insert from a local CSV via clickhouse-client
-- (run from host or inside the container)
clickhouse-client --password changeme \
    --query "INSERT INTO my_table FORMAT CSV" < data.csv

-- Read a remote CSV directly
SELECT * FROM url('https://example.com/data.csv', CSV, 'id UInt64, name String, value Float64');

-- Read a local file (inside the container)
SELECT * FROM file('data.parquet', Parquet);
```

## Exporting Data

```sql
-- Export to CSV
clickhouse-client --password changeme \
    --query "SELECT * FROM my_table FORMAT CSV" > output.csv

-- Export to JSON
clickhouse-client --password changeme \
    --query "SELECT * FROM my_table FORMAT JSONEachRow" > output.json

-- Available formats: CSV, TSV, JSON, JSONEachRow, Parquet, Arrow, ORC, etc.
```
