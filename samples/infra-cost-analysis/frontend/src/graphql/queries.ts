import { gql } from '@apollo/client';

export const COST_BY_SERVICE = gql`
  query CostByService($startMonth: String!, $endMonth: String!) {
    costByService(startMonth: $startMonth, endMonth: $endMonth) {
      service
      productName
      totalCost
      usageCount
    }
  }
`;

export const COST_BY_ACCOUNT = gql`
  query CostByAccount($startMonth: String!, $endMonth: String!) {
    costByAccount(startMonth: $startMonth, endMonth: $endMonth) {
      accountId
      accountName
      totalCost
    }
  }
`;

export const COST_OVER_TIME = gql`
  query CostOverTime($startMonth: String!, $endMonth: String!, $service: String) {
    costOverTime(startMonth: $startMonth, endMonth: $endMonth, service: $service) {
      month
      totalCost
      service
    }
  }
`;

export const COST_BY_REGION = gql`
  query CostByRegion($startMonth: String!, $endMonth: String!) {
    costByRegion(startMonth: $startMonth, endMonth: $endMonth) {
      region
      totalCost
    }
  }
`;

export const TOP_RESOURCES = gql`
  query TopResources($startMonth: String!, $endMonth: String!, $limit: Int) {
    topResources(startMonth: $startMonth, endMonth: $endMonth, limit: $limit) {
      resourceId
      service
      accountId
      region
      totalCost
    }
  }
`;

export const COST_SUMMARY = gql`
  query CostSummary($startMonth: String!, $endMonth: String!) {
    costSummary(startMonth: $startMonth, endMonth: $endMonth) {
      totalCost
      serviceCount
      accountCount
      regionCount
      resourceCount
      averageDailyCost
    }
  }
`;
