import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { createClient } from '@clickhouse/client';
import type { ClickHouseClient } from '@clickhouse/client';
import { ApolloServer } from '@apollo/server';
import { v4 as uuidv4 } from 'uuid';
import { typeDefs } from '../src/schema.js';

const TEST_DB = 'infra_costs_test';

const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS ${TEST_DB}.cur2_line_items
(
    identity_line_item_id        String,
    bill_billing_period_start    Date,
    bill_billing_period_end      Date,
    bill_payer_account_id        String,
    bill_payer_account_name      String,
    bill_billing_entity          String,
    bill_bill_type               String,
    bill_invoice_id              String,
    line_item_usage_account_id   String,
    line_item_usage_account_name String,
    line_item_line_item_type     String,
    line_item_usage_start_date   DateTime,
    line_item_usage_end_date     DateTime,
    line_item_product_code       String,
    line_item_usage_type         String,
    line_item_operation          String,
    line_item_availability_zone  String,
    line_item_resource_id        String,
    line_item_usage_amount       Float64,
    line_item_currency_code      String,
    line_item_unblended_rate     Float64,
    line_item_unblended_cost     Float64,
    line_item_blended_rate       Float64,
    line_item_blended_cost       Float64,
    line_item_net_unblended_cost Float64,
    line_item_line_item_description String,
    pricing_public_on_demand_cost Float64,
    pricing_public_on_demand_rate Float64,
    pricing_term                 String,
    pricing_unit                 String,
    product_product_name         String,
    product_product_family       String,
    product_region_code          String,
    product_instance_type        String,
    product_operating_system     String,
    product_servicecode          String,
    resource_tags                Map(String, String),
    billing_month                UInt32
)
ENGINE = MergeTree()
PARTITION BY billing_month
ORDER BY (line_item_product_code, line_item_usage_account_id, line_item_usage_start_date, identity_line_item_id)
SETTINGS index_granularity = 8192
`;

// ---------------------------------------------------------------------------
// Test fixture generation
// ---------------------------------------------------------------------------

interface TestRow {
  identity_line_item_id: string;
  bill_billing_period_start: string;
  bill_billing_period_end: string;
  bill_payer_account_id: string;
  bill_payer_account_name: string;
  bill_billing_entity: string;
  bill_bill_type: string;
  bill_invoice_id: string;
  line_item_usage_account_id: string;
  line_item_usage_account_name: string;
  line_item_line_item_type: string;
  line_item_usage_start_date: string;
  line_item_usage_end_date: string;
  line_item_product_code: string;
  line_item_usage_type: string;
  line_item_operation: string;
  line_item_availability_zone: string;
  line_item_resource_id: string;
  line_item_usage_amount: number;
  line_item_currency_code: string;
  line_item_unblended_rate: number;
  line_item_unblended_cost: number;
  line_item_blended_rate: number;
  line_item_blended_cost: number;
  line_item_net_unblended_cost: number;
  line_item_line_item_description: string;
  pricing_public_on_demand_cost: number;
  pricing_public_on_demand_rate: number;
  pricing_term: string;
  pricing_unit: string;
  product_product_name: string;
  product_product_family: string;
  product_region_code: string;
  product_instance_type: string;
  product_operating_system: string;
  product_servicecode: string;
  resource_tags: Record<string, string>;
  billing_month: number;
}

const TEST_ACCOUNTS = [
  { id: '111111111111', name: 'Production' },
  { id: '222222222222', name: 'Staging' },
  { id: '333333333333', name: 'Development' },
];

const TEST_SERVICES = [
  {
    productCode: 'AmazonEC2',
    productName: 'Amazon Elastic Compute Cloud',
    productFamily: 'Compute Instance',
    rate: 0.192,
    unit: 'Hrs',
    usageType: 'BoxUsage:m5.xlarge',
    operation: 'RunInstances',
    instanceType: 'm5.xlarge',
    resourceId: 'i-test0001',
    region: 'us-east-1',
  },
  {
    productCode: 'AmazonS3',
    productName: 'Amazon Simple Storage Service',
    productFamily: 'Storage',
    rate: 0.023,
    unit: 'GB-Mo',
    usageType: 'TimedStorage-ByteHrs',
    operation: 'PutObject',
    instanceType: '',
    resourceId: 'arn:aws:s3:::test-bucket',
    region: 'us-west-2',
  },
  {
    productCode: 'AmazonRDS',
    productName: 'Amazon Relational Database Service',
    productFamily: 'Database Instance',
    rate: 0.48,
    unit: 'Hrs',
    usageType: 'InstanceUsage:db.r5.xlarge',
    operation: 'CreateDBInstance',
    instanceType: 'db.r5.xlarge',
    resourceId: 'arn:aws:rds:us-east-1:test-db',
    region: 'us-east-1',
  },
  {
    productCode: 'AWSLambda',
    productName: 'AWS Lambda',
    productFamily: 'Serverless',
    rate: 0.0000166667,
    unit: 'Lambda-GB-Second',
    usageType: 'Lambda-GB-Second',
    operation: 'Invoke',
    instanceType: '',
    resourceId: 'arn:aws:lambda:us-east-1:test-fn',
    region: 'eu-west-1',
  },
];

const TEST_MONTHS = [
  { year: 2025, month: 9, ym: 202509 },
  { year: 2025, month: 10, ym: 202510 },
  { year: 2025, month: 11, ym: 202511 },
];

function generateTestFixtures(): TestRow[] {
  const rows: TestRow[] = [];

  for (const month of TEST_MONTHS) {
    const periodStart = `${month.year}-${String(month.month).padStart(2, '0')}-01`;
    const daysInMonth = new Date(month.year, month.month, 0).getDate();
    const periodEnd = `${month.year}-${String(month.month).padStart(2, '0')}-${daysInMonth}`;

    for (const account of TEST_ACCOUNTS) {
      for (const service of TEST_SERVICES) {
        // Generate 5 days of data per service per account per month
        for (let day = 1; day <= 5; day++) {
          const dayStr = String(day).padStart(2, '0');
          const usageAmount = 24; // fixed for deterministic tests
          const cost = usageAmount * service.rate;

          rows.push({
            identity_line_item_id: uuidv4(),
            bill_billing_period_start: periodStart,
            bill_billing_period_end: periodEnd,
            bill_payer_account_id: '000000000000',
            bill_payer_account_name: 'Organization Master',
            bill_billing_entity: 'AWS',
            bill_bill_type: 'Anniversary',
            bill_invoice_id: `INV-${month.ym}-TEST`,
            line_item_usage_account_id: account.id,
            line_item_usage_account_name: account.name,
            line_item_line_item_type: 'Usage',
            line_item_usage_start_date: `${month.year}-${String(month.month).padStart(2, '0')}-${dayStr} 00:00:00`,
            line_item_usage_end_date: `${month.year}-${String(month.month).padStart(2, '0')}-${dayStr} 23:59:59`,
            line_item_product_code: service.productCode,
            line_item_usage_type: `${service.region}-${service.usageType}`,
            line_item_operation: service.operation,
            line_item_availability_zone: `${service.region}a`,
            line_item_resource_id: service.resourceId,
            line_item_usage_amount: usageAmount,
            line_item_currency_code: 'USD',
            line_item_unblended_rate: service.rate,
            line_item_unblended_cost: Math.round(cost * 100) / 100,
            line_item_blended_rate: service.rate * 0.95,
            line_item_blended_cost: Math.round(cost * 0.95 * 100) / 100,
            line_item_net_unblended_cost: Math.round(cost * 0.92 * 100) / 100,
            line_item_line_item_description: `${service.unit} usage for ${service.productName}`,
            pricing_public_on_demand_cost: Math.round(cost * 1.1 * 100) / 100,
            pricing_public_on_demand_rate: service.rate * 1.1,
            pricing_term: 'OnDemand',
            pricing_unit: service.unit,
            product_product_name: service.productName,
            product_product_family: service.productFamily,
            product_region_code: service.region,
            product_instance_type: service.instanceType,
            product_operating_system: service.productCode === 'AmazonEC2' ? 'Linux' : '',
            product_servicecode: service.productCode,
            resource_tags: { Environment: 'test', Team: 'testing' },
            billing_month: month.ym,
          });
        }
      }
    }
  }

  return rows;
}

// Total expected: 3 months * 3 accounts * 4 services * 5 days = 180 rows
const EXPECTED_ROW_COUNT = 180;

// ---------------------------------------------------------------------------
// Test setup
// ---------------------------------------------------------------------------

let client: ClickHouseClient;
let testFixtures: TestRow[];

beforeAll(async () => {
  client = createClient({
    url: process.env.CLICKHOUSE_URL ?? 'http://localhost:8123',
    username: 'default',
    password: process.env.CLICKHOUSE_PASSWORD ?? 'changeme',
  });

  await client.command({ query: `DROP DATABASE IF EXISTS ${TEST_DB}` });
  await client.command({ query: `CREATE DATABASE ${TEST_DB}` });
  await client.command({ query: CREATE_TABLE_SQL });

  testFixtures = generateTestFixtures();

  await client.insert({
    table: `${TEST_DB}.cur2_line_items`,
    values: testFixtures,
    format: 'JSONEachRow',
  });
}, 30_000);

afterAll(async () => {
  await client.command({ query: `DROP DATABASE IF EXISTS ${TEST_DB}` });
  await client.close();
});

// ---------------------------------------------------------------------------
// Data insertion tests
// ---------------------------------------------------------------------------

describe('Data insertion', () => {
  it('should have inserted the expected number of rows', async () => {
    const result = await client.query({
      query: `SELECT count() AS cnt FROM ${TEST_DB}.cur2_line_items`,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ cnt: string }>();
    expect(Number(rows[0].cnt)).toBe(EXPECTED_ROW_COUNT);
  });

  it('should have correct partition structure', async () => {
    const result = await client.query({
      query: `SELECT DISTINCT billing_month FROM ${TEST_DB}.cur2_line_items ORDER BY billing_month`,
      format: 'JSONEachRow',
    });
    const months = await result.json<{ billing_month: number }>();
    expect(months.map((m) => m.billing_month)).toEqual([202509, 202510, 202511]);
  });

  it('should have correct account distribution', async () => {
    const result = await client.query({
      query: `SELECT DISTINCT line_item_usage_account_id FROM ${TEST_DB}.cur2_line_items ORDER BY line_item_usage_account_id`,
      format: 'JSONEachRow',
    });
    const accounts = await result.json<{ line_item_usage_account_id: string }>();
    expect(accounts.map((a) => a.line_item_usage_account_id)).toEqual([
      '111111111111',
      '222222222222',
      '333333333333',
    ]);
  });
});

// ---------------------------------------------------------------------------
// Aggregation query tests
// ---------------------------------------------------------------------------

describe('Cost by service aggregation', () => {
  it('should return costs grouped by service', async () => {
    const result = await client.query({
      query: `
        SELECT
          line_item_product_code AS service,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
        GROUP BY service
        ORDER BY totalCost DESC
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ service: string; totalCost: number }>();
    expect(rows.length).toBe(4); // 4 services in test data
    expect(rows[0].service).toBeDefined();
    expect(Number(rows[0].totalCost)).toBeGreaterThan(0);
  });

  it('should have highest costs for RDS (highest rate * 24hrs)', async () => {
    const result = await client.query({
      query: `
        SELECT
          line_item_product_code AS service,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
        GROUP BY service
        ORDER BY totalCost DESC
        LIMIT 1
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ service: string; totalCost: number }>();
    // RDS at $0.48/hr * 24hrs = $11.52/day, EC2 at $0.192/hr * 24hrs = $4.608/day
    expect(rows[0].service).toBe('AmazonRDS');
  });
});

describe('Cost by account aggregation', () => {
  it('should return costs grouped by account', async () => {
    const result = await client.query({
      query: `
        SELECT
          line_item_usage_account_id AS accountId,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
        GROUP BY accountId
        ORDER BY totalCost DESC
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ accountId: string; totalCost: number }>();
    expect(rows.length).toBe(3);
    // All accounts have same data, so costs should be equal
    const costs = rows.map((r) => Number(r.totalCost));
    expect(costs[0]).toBe(costs[1]);
    expect(costs[1]).toBe(costs[2]);
  });
});

describe('Cost over time aggregation', () => {
  it('should return monthly cost totals', async () => {
    const result = await client.query({
      query: `
        SELECT
          billing_month AS month,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
        GROUP BY billing_month
        ORDER BY billing_month
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ month: number; totalCost: number }>();
    expect(rows.length).toBe(3);
    // Each month should have same cost since test data is uniform
    const costs = rows.map((r) => Number(r.totalCost));
    expect(costs[0]).toBeGreaterThan(0);
  });
});

describe('Cost by region aggregation', () => {
  it('should return costs grouped by region', async () => {
    const result = await client.query({
      query: `
        SELECT
          product_region_code AS region,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
          AND product_region_code != ''
        GROUP BY region
        ORDER BY totalCost DESC
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ region: string; totalCost: number }>();
    // Test data uses 3 regions: us-east-1, us-west-2, eu-west-1
    expect(rows.length).toBe(3);
    const regions = rows.map((r) => r.region);
    expect(regions).toContain('us-east-1');
    expect(regions).toContain('us-west-2');
    expect(regions).toContain('eu-west-1');
  });
});

describe('Top resources aggregation', () => {
  it('should return resources ordered by cost descending', async () => {
    const result = await client.query({
      query: `
        SELECT
          line_item_resource_id AS resourceId,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM ${TEST_DB}.cur2_line_items
        WHERE billing_month >= 202509 AND billing_month <= 202511
          AND line_item_line_item_type = 'Usage'
          AND line_item_resource_id != ''
        GROUP BY resourceId
        ORDER BY totalCost DESC
        LIMIT 5
      `,
      format: 'JSONEachRow',
    });
    const rows = await result.json<{ resourceId: string; totalCost: number }>();
    expect(rows.length).toBeLessThanOrEqual(5);
    expect(rows.length).toBeGreaterThan(0);
    // Verify descending order
    for (let i = 1; i < rows.length; i++) {
      expect(Number(rows[i].totalCost)).toBeLessThanOrEqual(Number(rows[i - 1].totalCost));
    }
  });
});

// ---------------------------------------------------------------------------
// GraphQL resolver tests
// ---------------------------------------------------------------------------

describe('GraphQL resolver layer', () => {
  let gqlClient: ClickHouseClient;
  let apolloServer: ApolloServer;

  beforeAll(async () => {
    gqlClient = createClient({
      url: process.env.CLICKHOUSE_URL ?? 'http://localhost:8123',
      username: 'default',
      password: process.env.CLICKHOUSE_PASSWORD ?? 'changeme',
      database: TEST_DB,
    });

    // Build resolvers that use the test database client
    const testResolvers = {
      Query: {
        costByService: async (_: unknown, args: { startMonth: string; endMonth: string }) => {
          const result = await gqlClient.query({
            query: `SELECT
              line_item_product_code AS service,
              any(product_product_name) AS productName,
              round(sum(line_item_unblended_cost), 2) AS totalCost,
              round(sum(line_item_usage_amount), 2) AS usageCount
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'
            GROUP BY line_item_product_code
            ORDER BY totalCost DESC`,
            query_params: { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
            format: 'JSONEachRow',
          });
          return result.json();
        },
        costByAccount: async (_: unknown, args: { startMonth: string; endMonth: string }) => {
          const result = await gqlClient.query({
            query: `SELECT
              line_item_usage_account_id AS accountId,
              any(line_item_usage_account_name) AS accountName,
              round(sum(line_item_unblended_cost), 2) AS totalCost
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'
            GROUP BY line_item_usage_account_id
            ORDER BY totalCost DESC`,
            query_params: { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
            format: 'JSONEachRow',
          });
          return result.json();
        },
        costOverTime: async (_: unknown, args: { startMonth: string; endMonth: string; service?: string }) => {
          const serviceFilter = args.service ? 'AND line_item_product_code = {service:String}' : '';
          const result = await gqlClient.query({
            query: `SELECT
              toString(billing_month) AS month,
              round(sum(line_item_unblended_cost), 2) AS totalCost
              ${args.service ? ", line_item_product_code AS service" : ""}
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'
              ${serviceFilter}
            GROUP BY billing_month ${args.service ? ", line_item_product_code" : ""}
            ORDER BY billing_month ASC`,
            query_params: {
              startMonth: Number(args.startMonth),
              endMonth: Number(args.endMonth),
              ...(args.service ? { service: args.service } : {}),
            },
            format: 'JSONEachRow',
          });
          return result.json();
        },
        costByRegion: async (_: unknown, args: { startMonth: string; endMonth: string }) => {
          const result = await gqlClient.query({
            query: `SELECT
              product_region_code AS region,
              round(sum(line_item_unblended_cost), 2) AS totalCost
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'
              AND product_region_code != ''
            GROUP BY product_region_code
            ORDER BY totalCost DESC`,
            query_params: { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
            format: 'JSONEachRow',
          });
          return result.json();
        },
        topResources: async (_: unknown, args: { startMonth: string; endMonth: string; limit?: number }) => {
          const limit = args.limit ?? 20;
          const result = await gqlClient.query({
            query: `SELECT
              line_item_resource_id AS resourceId,
              any(line_item_product_code) AS service,
              any(line_item_usage_account_id) AS accountId,
              any(product_region_code) AS region,
              round(sum(line_item_unblended_cost), 2) AS totalCost
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'
              AND line_item_resource_id != ''
            GROUP BY line_item_resource_id
            ORDER BY totalCost DESC
            LIMIT {limit:UInt32}`,
            query_params: { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth), limit },
            format: 'JSONEachRow',
          });
          return result.json();
        },
        costSummary: async (_: unknown, args: { startMonth: string; endMonth: string }) => {
          const result = await gqlClient.query({
            query: `SELECT
              round(sum(line_item_unblended_cost), 2) AS totalCost,
              toUInt32(uniq(line_item_product_code)) AS serviceCount,
              toUInt32(uniq(line_item_usage_account_id)) AS accountCount,
              toUInt32(uniq(product_region_code)) AS regionCount,
              toUInt32(uniq(line_item_resource_id)) AS resourceCount,
              round(sum(line_item_unblended_cost) / greatest(dateDiff('day', min(line_item_usage_start_date), max(line_item_usage_end_date)), 1), 2) AS averageDailyCost
            FROM cur2_line_items
            WHERE billing_month >= {startMonth:UInt32}
              AND billing_month <= {endMonth:UInt32}
              AND line_item_line_item_type = 'Usage'`,
            query_params: { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
            format: 'JSONEachRow',
          });
          const rows = await result.json<Record<string, unknown>[]>();
          return rows[0];
        },
      },
    };

    apolloServer = new ApolloServer({
      typeDefs,
      resolvers: testResolvers,
    });
    await apolloServer.start();
  });

  afterAll(async () => {
    await apolloServer?.stop();
    await gqlClient?.close();
  });

  it('should resolve costByService query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { costByService(startMonth: "202509", endMonth: "202511") { service productName totalCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as { costByService: Array<{ service: string; totalCost: number }> };
      expect(data.costByService.length).toBe(4);
      expect(data.costByService[0].totalCost).toBeGreaterThan(0);
    }
  });

  it('should resolve costByAccount query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { costByAccount(startMonth: "202509", endMonth: "202511") { accountId accountName totalCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as { costByAccount: Array<{ accountId: string; totalCost: number }> };
      expect(data.costByAccount.length).toBe(3);
    }
  });

  it('should resolve costOverTime query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { costOverTime(startMonth: "202509", endMonth: "202511") { month totalCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as { costOverTime: Array<{ month: string; totalCost: number }> };
      expect(data.costOverTime.length).toBe(3);
    }
  });

  it('should resolve costByRegion query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { costByRegion(startMonth: "202509", endMonth: "202511") { region totalCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as { costByRegion: Array<{ region: string }> };
      expect(data.costByRegion.length).toBe(3);
    }
  });

  it('should resolve topResources query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { topResources(startMonth: "202509", endMonth: "202511", limit: 5) { resourceId service totalCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as { topResources: Array<{ resourceId: string; totalCost: number }> };
      expect(data.topResources.length).toBeLessThanOrEqual(5);
      // Verify descending order
      for (let i = 1; i < data.topResources.length; i++) {
        expect(data.topResources[i].totalCost).toBeLessThanOrEqual(data.topResources[i - 1].totalCost);
      }
    }
  });

  it('should resolve costSummary query', async () => {
    const result = await apolloServer.executeOperation({
      query: `query { costSummary(startMonth: "202509", endMonth: "202511") { totalCost serviceCount accountCount regionCount averageDailyCost } }`,
    });

    expect(result.body.kind).toBe('single');
    if (result.body.kind === 'single') {
      expect(result.body.singleResult.errors).toBeUndefined();
      const data = result.body.singleResult.data as {
        costSummary: { totalCost: number; serviceCount: number; accountCount: number; regionCount: number };
      };
      expect(data.costSummary.totalCost).toBeGreaterThan(0);
      expect(data.costSummary.serviceCount).toBe(4);
      expect(data.costSummary.accountCount).toBe(3);
      expect(data.costSummary.regionCount).toBe(3);
    }
  });
});
