import { queryRows } from './clickhouse.js';

interface MonthRange {
  startMonth: string;
  endMonth: string;
}

export const resolvers = {
  Query: {
    costByService: async (_: unknown, args: MonthRange) => {
      return queryRows(
        `SELECT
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
        { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
      );
    },

    costByAccount: async (_: unknown, args: MonthRange) => {
      return queryRows(
        `SELECT
          line_item_usage_account_id AS accountId,
          any(line_item_usage_account_name) AS accountName,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM cur2_line_items
        WHERE billing_month >= {startMonth:UInt32}
          AND billing_month <= {endMonth:UInt32}
          AND line_item_line_item_type = 'Usage'
        GROUP BY line_item_usage_account_id
        ORDER BY totalCost DESC`,
        { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
      );
    },

    costOverTime: async (
      _: unknown,
      args: MonthRange & { service?: string },
    ) => {
      const serviceFilter = args.service
        ? 'AND line_item_product_code = {service:String}'
        : '';
      return queryRows(
        `SELECT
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
        {
          startMonth: Number(args.startMonth),
          endMonth: Number(args.endMonth),
          ...(args.service ? { service: args.service } : {}),
        },
      );
    },

    costByRegion: async (_: unknown, args: MonthRange) => {
      return queryRows(
        `SELECT
          product_region_code AS region,
          round(sum(line_item_unblended_cost), 2) AS totalCost
        FROM cur2_line_items
        WHERE billing_month >= {startMonth:UInt32}
          AND billing_month <= {endMonth:UInt32}
          AND line_item_line_item_type = 'Usage'
          AND product_region_code != ''
        GROUP BY product_region_code
        ORDER BY totalCost DESC`,
        { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
      );
    },

    topResources: async (
      _: unknown,
      args: MonthRange & { limit?: number },
    ) => {
      const limit = args.limit ?? 20;
      return queryRows(
        `SELECT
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
        {
          startMonth: Number(args.startMonth),
          endMonth: Number(args.endMonth),
          limit,
        },
      );
    },

    costSummary: async (_: unknown, args: MonthRange) => {
      const rows = await queryRows<Record<string, unknown>>(
        `SELECT
          round(sum(line_item_unblended_cost), 2) AS totalCost,
          toUInt32(uniq(line_item_product_code)) AS serviceCount,
          toUInt32(uniq(line_item_usage_account_id)) AS accountCount,
          toUInt32(uniq(product_region_code)) AS regionCount,
          toUInt32(uniq(line_item_resource_id)) AS resourceCount,
          round(
            sum(line_item_unblended_cost) /
            greatest(dateDiff('day', min(line_item_usage_start_date), max(line_item_usage_end_date)), 1),
            2
          ) AS averageDailyCost
        FROM cur2_line_items
        WHERE billing_month >= {startMonth:UInt32}
          AND billing_month <= {endMonth:UInt32}
          AND line_item_line_item_type = 'Usage'`,
        { startMonth: Number(args.startMonth), endMonth: Number(args.endMonth) },
      );
      return rows[0];
    },
  },
};
