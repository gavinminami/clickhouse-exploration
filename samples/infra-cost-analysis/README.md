# Infrastructure Cost Analysis

A sample application that analyzes and visualizes AWS infrastructure costs using ClickHouse as the analytics backend.

## Architecture

```
┌──────────────┐     GraphQL     ┌──────────────┐     SQL      ┌──────────────┐
│  React App   │ ──────────────> │  Apollo       │ ──────────> │  ClickHouse  │
│  (Recharts)  │ <────────────── │  Server       │ <────────── │              │
│  :5173       │     JSON        │  :4000        │   JSONEach  │  :8123       │
└──────────────┘                 └──────────────┘    Row       └──────────────┘
```

- **Frontend**: React 19 + Recharts + Apollo Client, served by Vite
- **Backend**: Apollo Server 4 + Express 5, TypeScript
- **Database**: ClickHouse with a schema modeled after AWS CUR2 (Cost and Usage Report v2)

## Prerequisites

- Node.js >= 18
- ClickHouse running locally (see [parent repo README](../../README.md) for Docker setup)

## Quick Start

```bash
# Install dependencies
npm install

# Seed ClickHouse with sample data (~70K rows, 6 months of AWS cost data)
npm run seed

# Start backend (port 4000) and frontend (port 5173)
npm run dev
```

Open http://localhost:5173 to view the dashboard.

## Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start backend + frontend in dev mode |
| `npm run seed` | Populate ClickHouse with sample CUR2 data |
| `npm test` | Run integration tests |
| `npm run build` | Build backend + frontend for production |

## Sample Data

The seed script generates realistic AWS CUR2 data including:

- **5 AWS accounts**: Production, Staging, Development, Data Platform, Security
- **8 services**: EC2, S3, RDS, Lambda, CloudFront, DynamoDB, EKS, ElastiCache
- **6 regions**: us-east-1, us-west-2, eu-west-1, eu-central-1, ap-southeast-1, ap-northeast-1
- **6 months**: Sep 2025 - Feb 2026
- **Resource tags**: Environment, Team, Application, CostCenter
- **Pricing terms**: OnDemand, Reserved, Spot

## GraphQL API

The backend exposes these queries at `http://localhost:4000/graphql`:

- `costByService(startMonth, endMonth)` - Cost breakdown by AWS service
- `costByAccount(startMonth, endMonth)` - Cost breakdown by AWS account
- `costOverTime(startMonth, endMonth, service?)` - Monthly cost trend
- `costByRegion(startMonth, endMonth)` - Cost by AWS region
- `topResources(startMonth, endMonth, limit?)` - Most expensive resources
- `costSummary(startMonth, endMonth)` - Summary KPIs

Month parameters use `YYYYMM` format (e.g., `"202509"`).

## ClickHouse Schema

The data is stored in `infra_costs.cur2_line_items`, a MergeTree table partitioned by `billing_month` (YYYYMM). Key columns mirror the AWS CUR2 format: billing period, account, service, operation, usage type, region, resource ID, costs (unblended/blended/net), pricing terms, and resource tags.

## Integration Tests

Tests run against a dedicated `infra_costs_test` database that is created and dropped automatically:

```bash
npm test
```

Tests verify data insertion, ClickHouse aggregation queries, and GraphQL resolver execution.
