import { createClient } from '@clickhouse/client';

export function createClickHouseClient(database?: string) {
  return createClient({
    url: process.env.CLICKHOUSE_URL ?? 'http://localhost:8123',
    username: process.env.CLICKHOUSE_USER ?? 'default',
    password: process.env.CLICKHOUSE_PASSWORD ?? 'changeme',
    database: database ?? process.env.CLICKHOUSE_DATABASE ?? 'infra_costs',
  });
}

const clickhouse = createClickHouseClient();
export default clickhouse;

export async function queryRows<T>(
  query: string,
  params?: Record<string, unknown>,
): Promise<T[]> {
  const result = await clickhouse.query({
    query,
    query_params: params,
    format: 'JSONEachRow',
  });
  return result.json<T>();
}
