import { createClickHouseClient } from './clickhouse.js';
import { v4 as uuidv4 } from 'uuid';
import type { CUR2LineItem } from './types.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACCOUNTS = [
  { id: '111111111111', name: 'Production' },
  { id: '222222222222', name: 'Staging' },
  { id: '333333333333', name: 'Development' },
  { id: '444444444444', name: 'Data Platform' },
  { id: '555555555555', name: 'Security' },
];

const PAYER = { id: '000000000000', name: 'Organization Master' };

const REGIONS = [
  'us-east-1',
  'us-west-2',
  'eu-west-1',
  'eu-central-1',
  'ap-southeast-1',
  'ap-northeast-1',
];

const AZ_SUFFIXES = ['a', 'b', 'c'];

interface UsageType {
  type: string;
  rate: number;
  unit: string;
  dailyAmountRange: [number, number];
}

interface ServiceDef {
  productCode: string;
  productName: string;
  productFamily: string;
  operations: string[];
  usageTypes: UsageType[];
  instanceTypes: string[];
  resourceIdPrefix: string;
  pricingTerms: string[];
  resourcesPerAccount: number;
}

const SERVICES: ServiceDef[] = [
  {
    productCode: 'AmazonEC2',
    productName: 'Amazon Elastic Compute Cloud',
    productFamily: 'Compute Instance',
    operations: ['RunInstances', 'RunInstances:0002'],
    usageTypes: [
      { type: 'BoxUsage:m5.xlarge', rate: 0.192, unit: 'Hrs', dailyAmountRange: [8, 24] },
      { type: 'BoxUsage:m5.2xlarge', rate: 0.384, unit: 'Hrs', dailyAmountRange: [4, 24] },
      { type: 'BoxUsage:c5.xlarge', rate: 0.17, unit: 'Hrs', dailyAmountRange: [6, 24] },
      { type: 'BoxUsage:r6g.large', rate: 0.1008, unit: 'Hrs', dailyAmountRange: [12, 24] },
      { type: 'BoxUsage:t3.medium', rate: 0.0416, unit: 'Hrs', dailyAmountRange: [2, 24] },
    ],
    instanceTypes: ['m5.xlarge', 'm5.2xlarge', 'c5.xlarge', 'r6g.large', 't3.medium'],
    resourceIdPrefix: 'i-',
    pricingTerms: ['OnDemand', 'Reserved', 'Spot'],
    resourcesPerAccount: 6,
  },
  {
    productCode: 'AmazonS3',
    productName: 'Amazon Simple Storage Service',
    productFamily: 'Storage',
    operations: ['PutObject', 'GetObject', 'ListBucket'],
    usageTypes: [
      { type: 'TimedStorage-ByteHrs', rate: 0.023, unit: 'GB-Mo', dailyAmountRange: [100, 5000] },
      { type: 'Requests-Tier1', rate: 0.000005, unit: 'Requests', dailyAmountRange: [10000, 500000] },
      { type: 'DataTransfer-Out-Bytes', rate: 0.09, unit: 'GB', dailyAmountRange: [1, 100] },
    ],
    instanceTypes: [],
    resourceIdPrefix: 'arn:aws:s3:::',
    pricingTerms: ['OnDemand'],
    resourcesPerAccount: 4,
  },
  {
    productCode: 'AmazonRDS',
    productName: 'Amazon Relational Database Service',
    productFamily: 'Database Instance',
    operations: ['CreateDBInstance'],
    usageTypes: [
      { type: 'InstanceUsage:db.r5.xlarge', rate: 0.48, unit: 'Hrs', dailyAmountRange: [24, 24] },
      { type: 'InstanceUsage:db.r5.2xlarge', rate: 0.96, unit: 'Hrs', dailyAmountRange: [24, 24] },
      { type: 'RDS:GP2-Storage', rate: 0.115, unit: 'GB-Mo', dailyAmountRange: [50, 500] },
    ],
    instanceTypes: ['db.r5.xlarge', 'db.r5.2xlarge'],
    resourceIdPrefix: 'arn:aws:rds:',
    pricingTerms: ['OnDemand', 'Reserved'],
    resourcesPerAccount: 3,
  },
  {
    productCode: 'AWSLambda',
    productName: 'AWS Lambda',
    productFamily: 'Serverless',
    operations: ['Invoke'],
    usageTypes: [
      { type: 'Lambda-GB-Second', rate: 0.0000166667, unit: 'Lambda-GB-Second', dailyAmountRange: [50000, 2000000] },
      { type: 'Request', rate: 0.0000002, unit: 'Requests', dailyAmountRange: [100000, 5000000] },
    ],
    instanceTypes: [],
    resourceIdPrefix: 'arn:aws:lambda:',
    pricingTerms: ['OnDemand'],
    resourcesPerAccount: 5,
  },
  {
    productCode: 'AmazonCloudFront',
    productName: 'Amazon CloudFront',
    productFamily: 'Data Transfer',
    operations: ['GET', 'HEAD'],
    usageTypes: [
      { type: 'DataTransfer-Out-Bytes', rate: 0.085, unit: 'GB', dailyAmountRange: [10, 500] },
      { type: 'Requests-Tier1', rate: 0.0000001, unit: 'Requests', dailyAmountRange: [500000, 10000000] },
    ],
    instanceTypes: [],
    resourceIdPrefix: 'arn:aws:cloudfront:',
    pricingTerms: ['OnDemand'],
    resourcesPerAccount: 2,
  },
  {
    productCode: 'AmazonDynamoDB',
    productName: 'Amazon DynamoDB',
    productFamily: 'Database',
    operations: ['GetItem', 'PutItem', 'Query'],
    usageTypes: [
      { type: 'ReadCapacityUnit-Hrs', rate: 0.00013, unit: 'Hrs', dailyAmountRange: [500, 5000] },
      { type: 'WriteCapacityUnit-Hrs', rate: 0.00065, unit: 'Hrs', dailyAmountRange: [200, 2000] },
      { type: 'TimedStorage-ByteHrs', rate: 0.25, unit: 'GB-Mo', dailyAmountRange: [5, 100] },
    ],
    instanceTypes: [],
    resourceIdPrefix: 'arn:aws:dynamodb:',
    pricingTerms: ['OnDemand'],
    resourcesPerAccount: 3,
  },
  {
    productCode: 'AmazonEKS',
    productName: 'Amazon Elastic Kubernetes Service',
    productFamily: 'Compute',
    operations: ['CreateCluster'],
    usageTypes: [
      { type: 'AmazonEKS-Hours:perCluster', rate: 0.10, unit: 'Hrs', dailyAmountRange: [24, 24] },
    ],
    instanceTypes: [],
    resourceIdPrefix: 'arn:aws:eks:',
    pricingTerms: ['OnDemand'],
    resourcesPerAccount: 1,
  },
  {
    productCode: 'AmazonElastiCache',
    productName: 'Amazon ElastiCache',
    productFamily: 'Cache Instance',
    operations: ['CreateCacheCluster'],
    usageTypes: [
      { type: 'NodeUsage:cache.r6g.large', rate: 0.166, unit: 'Hrs', dailyAmountRange: [24, 24] },
    ],
    instanceTypes: ['cache.r6g.large'],
    resourceIdPrefix: 'arn:aws:elasticache:',
    pricingTerms: ['OnDemand', 'Reserved'],
    resourcesPerAccount: 2,
  },
];

const TAG_VALUES = {
  Environment: ['production', 'staging', 'development', 'sandbox'],
  Team: ['platform', 'backend', 'frontend', 'data-engineering', 'security', 'devops'],
  Application: ['web-api', 'data-pipeline', 'auth-service', 'cdn', 'monitoring', 'ml-training'],
  CostCenter: ['CC-1001', 'CC-1002', 'CC-1003', 'CC-1004'],
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min: number, max: number): number {
  return Math.random() * (max - min) + min;
}

function pick<T>(arr: T[]): T {
  return arr[randomInt(0, arr.length - 1)];
}

function randomHex(len: number): string {
  return Array.from({ length: len }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function formatDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function formatDateTime(d: Date): string {
  return d.toISOString().slice(0, 19).replace('T', ' ');
}

function generateResourceId(service: ServiceDef, region: string): string {
  if (service.resourceIdPrefix === 'i-') {
    return `i-${randomHex(17)}`;
  }
  if (service.resourceIdPrefix.startsWith('arn:aws:s3')) {
    const names = ['data-lake', 'logs', 'assets', 'backups', 'uploads', 'config', 'ml-models'];
    return `arn:aws:s3:::${pick(names)}-${randomHex(6)}`;
  }
  return `${service.resourceIdPrefix}${region}:${randomHex(12)}`;
}

function generateTags(accountName: string): Record<string, string> {
  const env = accountName.toLowerCase() === 'production'
    ? 'production'
    : accountName.toLowerCase() === 'staging'
      ? 'staging'
      : pick(TAG_VALUES.Environment);
  return {
    Environment: env,
    Team: pick(TAG_VALUES.Team),
    Application: pick(TAG_VALUES.Application),
    CostCenter: pick(TAG_VALUES.CostCenter),
  };
}

// ---------------------------------------------------------------------------
// DDL
// ---------------------------------------------------------------------------

export const CREATE_DATABASE_SQL = `CREATE DATABASE IF NOT EXISTS infra_costs`;

export const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS infra_costs.cur2_line_items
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
// Data generation
// ---------------------------------------------------------------------------

const BILLING_MONTHS = [
  { year: 2025, month: 9 },
  { year: 2025, month: 10 },
  { year: 2025, month: 11 },
  { year: 2025, month: 12 },
  { year: 2026, month: 1 },
  { year: 2026, month: 2 },
];

interface ResourceInfo {
  id: string;
  region: string;
  az: string;
  tags: Record<string, string>;
  usageTypeIdx: number;
  instanceType: string;
  pricingTerm: string;
}

function preGenerateResources(
  service: ServiceDef,
  account: { id: string; name: string },
): ResourceInfo[] {
  const resources: ResourceInfo[] = [];
  for (let i = 0; i < service.resourcesPerAccount; i++) {
    const region = pick(REGIONS);
    const az = `${region}${pick(AZ_SUFFIXES)}`;
    const usageTypeIdx = i % service.usageTypes.length;
    const instanceType =
      service.instanceTypes.length > 0
        ? service.instanceTypes[usageTypeIdx % service.instanceTypes.length]
        : '';
    resources.push({
      id: generateResourceId(service, region),
      region,
      az,
      tags: generateTags(account.name),
      usageTypeIdx,
      instanceType,
      pricingTerm: pick(service.pricingTerms),
    });
  }
  return resources;
}

function generateRows(
  billingMonth: { year: number; month: number },
  account: { id: string; name: string },
  service: ServiceDef,
  resources: ResourceInfo[],
): CUR2LineItem[] {
  const rows: CUR2LineItem[] = [];
  const ym =
    billingMonth.year * 100 + billingMonth.month;
  const days = daysInMonth(billingMonth.year, billingMonth.month);
  const periodStart = new Date(billingMonth.year, billingMonth.month - 1, 1);
  const periodEnd = new Date(billingMonth.year, billingMonth.month, 0);
  const invoiceId = `INV-${ym}-${account.id.slice(0, 4)}`;

  // Growth factor: costs increase slightly each month
  const monthIndex = BILLING_MONTHS.findIndex(
    (m) => m.year === billingMonth.year && m.month === billingMonth.month,
  );
  const growthFactor = 1 + monthIndex * 0.05;

  for (const resource of resources) {
    const usageType = service.usageTypes[resource.usageTypeIdx];

    for (let day = 1; day <= days; day++) {
      const usageStart = new Date(
        billingMonth.year,
        billingMonth.month - 1,
        day,
      );
      const usageEnd = new Date(
        billingMonth.year,
        billingMonth.month - 1,
        day,
        23,
        59,
        59,
      );

      const baseAmount = randomFloat(
        usageType.dailyAmountRange[0],
        usageType.dailyAmountRange[1],
      );
      const amount = baseAmount * growthFactor;
      const rate = usageType.rate;
      const cost = amount * rate;
      const blendedRate = rate * 0.95;
      const blendedCost = amount * blendedRate;
      const netCost = cost * 0.92;
      const onDemandRate = rate * 1.1;
      const onDemandCost = amount * onDemandRate;

      rows.push({
        identity_line_item_id: uuidv4(),
        bill_billing_period_start: formatDate(periodStart),
        bill_billing_period_end: formatDate(periodEnd),
        bill_payer_account_id: PAYER.id,
        bill_payer_account_name: PAYER.name,
        bill_billing_entity: 'AWS',
        bill_bill_type: 'Anniversary',
        bill_invoice_id: invoiceId,
        line_item_usage_account_id: account.id,
        line_item_usage_account_name: account.name,
        line_item_line_item_type: 'Usage',
        line_item_usage_start_date: formatDateTime(usageStart),
        line_item_usage_end_date: formatDateTime(usageEnd),
        line_item_product_code: service.productCode,
        line_item_usage_type: `${resource.region}-${usageType.type}`,
        line_item_operation: pick(service.operations),
        line_item_availability_zone: resource.az,
        line_item_resource_id: resource.id,
        line_item_usage_amount: Math.round(amount * 1000) / 1000,
        line_item_currency_code: 'USD',
        line_item_unblended_rate: rate,
        line_item_unblended_cost: Math.round(cost * 100) / 100,
        line_item_blended_rate: Math.round(blendedRate * 10000000) / 10000000,
        line_item_blended_cost: Math.round(blendedCost * 100) / 100,
        line_item_net_unblended_cost: Math.round(netCost * 100) / 100,
        line_item_line_item_description: `${usageType.unit} usage for ${service.productName}`,
        pricing_public_on_demand_cost: Math.round(onDemandCost * 100) / 100,
        pricing_public_on_demand_rate: Math.round(onDemandRate * 10000000) / 10000000,
        pricing_term: resource.pricingTerm,
        pricing_unit: usageType.unit,
        product_product_name: service.productName,
        product_product_family: service.productFamily,
        product_region_code: resource.region,
        product_instance_type: resource.instanceType,
        product_operating_system: service.productCode === 'AmazonEC2' ? 'Linux' : '',
        product_servicecode: service.productCode,
        resource_tags: resource.tags,
        billing_month: ym,
      });
    }
  }

  return rows;
}

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------

export async function seed(database = 'infra_costs') {
  // Use the 'default' database for DDL since the target DB may not exist yet
  const client = createClickHouseClient('default');

  console.log(`Creating database ${database}...`);
  await client.command({ query: `CREATE DATABASE IF NOT EXISTS ${database}` });

  const tableSQL = CREATE_TABLE_SQL.replace('infra_costs.cur2_line_items', `${database}.cur2_line_items`);
  console.log('Creating table cur2_line_items...');
  await client.command({ query: tableSQL });

  // Switch to the target database for inserts
  const dbClient = createClickHouseClient(database);

  const BATCH_SIZE = 10_000;
  let batch: CUR2LineItem[] = [];
  let totalRows = 0;

  async function flushBatch() {
    if (batch.length === 0) return;
    await dbClient.insert({
      table: 'cur2_line_items',
      values: batch,
      format: 'JSONEachRow',
    });
    totalRows += batch.length;
    process.stdout.write(`\r  Inserted ${totalRows} rows...`);
    batch = [];
  }

  // Pre-generate resource IDs per account+service so they persist across months
  const resourceMap = new Map<string, ResourceInfo[]>();
  for (const account of ACCOUNTS) {
    for (const service of SERVICES) {
      const key = `${account.id}:${service.productCode}`;
      resourceMap.set(key, preGenerateResources(service, account));
    }
  }

  for (const month of BILLING_MONTHS) {
    const ym = month.year * 100 + month.month;
    console.log(`\nGenerating data for ${ym}...`);

    for (const account of ACCOUNTS) {
      for (const service of SERVICES) {
        const key = `${account.id}:${service.productCode}`;
        const resources = resourceMap.get(key)!;
        const rows = generateRows(month, account, service, resources);
        batch.push(...rows);

        if (batch.length >= BATCH_SIZE) {
          await flushBatch();
        }
      }
    }
  }

  await flushBatch();
  console.log(`\n\nSeed complete: ${totalRows} total rows inserted into ${database}.cur2_line_items`);

  await dbClient.close();
  await client.close();
}

// Run directly
const isDirectRun = process.argv[1]?.includes('seed');
if (isDirectRun) {
  seed().catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
}
