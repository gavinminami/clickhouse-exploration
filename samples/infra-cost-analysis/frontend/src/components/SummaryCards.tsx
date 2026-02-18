import { useQuery } from '@apollo/client';
import { COST_SUMMARY } from '../graphql/queries';
import { formatCurrency, formatNumber } from '../lib/formatters';

interface CostSummary {
  totalCost: number;
  serviceCount: number;
  accountCount: number;
  regionCount: number;
  resourceCount: number;
  averageDailyCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function SummaryCards({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ costSummary: CostSummary }>(COST_SUMMARY, {
    variables: { startMonth, endMonth },
  });

  if (loading) return <div className="summary-cards loading">Loading summary...</div>;
  if (error) return <div className="summary-cards error">Error: {error.message}</div>;
  if (!data) return null;

  const s = data.costSummary;

  return (
    <div className="summary-cards">
      <div className="card">
        <div className="card-label">Total Cost</div>
        <div className="card-value">{formatCurrency(s.totalCost)}</div>
      </div>
      <div className="card">
        <div className="card-label">Services</div>
        <div className="card-value">{formatNumber(s.serviceCount)}</div>
      </div>
      <div className="card">
        <div className="card-label">Accounts</div>
        <div className="card-value">{formatNumber(s.accountCount)}</div>
      </div>
      <div className="card">
        <div className="card-label">Avg Daily Cost</div>
        <div className="card-value">{formatCurrency(s.averageDailyCost)}</div>
      </div>
    </div>
  );
}
