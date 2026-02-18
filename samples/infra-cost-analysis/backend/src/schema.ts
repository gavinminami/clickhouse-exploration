import gql from 'graphql-tag';

export const typeDefs = gql`
  type Query {
    """Total cost grouped by AWS service for a billing period range."""
    costByService(startMonth: String!, endMonth: String!): [ServiceCost!]!

    """Total cost grouped by AWS account."""
    costByAccount(startMonth: String!, endMonth: String!): [AccountCost!]!

    """Monthly cost totals over time, optionally filtered by service."""
    costOverTime(startMonth: String!, endMonth: String!, service: String): [MonthlyCost!]!

    """Total cost grouped by AWS region."""
    costByRegion(startMonth: String!, endMonth: String!): [RegionCost!]!

    """Top N most expensive individual resources."""
    topResources(startMonth: String!, endMonth: String!, limit: Int): [ResourceCost!]!

    """Summary KPIs for the given period."""
    costSummary(startMonth: String!, endMonth: String!): CostSummary!
  }

  type ServiceCost {
    service: String!
    productName: String!
    totalCost: Float!
    usageCount: Float!
  }

  type AccountCost {
    accountId: String!
    accountName: String!
    totalCost: Float!
  }

  type MonthlyCost {
    month: String!
    totalCost: Float!
    service: String
  }

  type RegionCost {
    region: String!
    totalCost: Float!
  }

  type ResourceCost {
    resourceId: String!
    service: String!
    accountId: String!
    region: String!
    totalCost: Float!
  }

  type CostSummary {
    totalCost: Float!
    serviceCount: Int!
    accountCount: Int!
    regionCount: Int!
    resourceCount: Int!
    averageDailyCost: Float!
  }
`;
