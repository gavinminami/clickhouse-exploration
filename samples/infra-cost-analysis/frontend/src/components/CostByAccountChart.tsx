import { useQuery } from '@apollo/client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { COST_BY_ACCOUNT } from '../graphql/queries';
import { formatCurrency } from '../lib/formatters';

interface AccountCost {
  accountId: string;
  accountName: string;
  totalCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function CostByAccountChart({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ costByAccount: AccountCost[] }>(COST_BY_ACCOUNT, {
    variables: { startMonth, endMonth },
  });

  if (loading) return <div className="chart-card loading">Loading...</div>;
  if (error) return <div className="chart-card error">Error: {error.message}</div>;
  if (!data) return null;

  const chartData = data.costByAccount.map((d) => ({
    ...d,
    label: `${d.accountName} (${d.accountId.slice(-4)})`,
  }));

  return (
    <div className="chart-card">
      <h3>Cost by Account</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis type="number" tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
          <YAxis type="category" dataKey="label" width={160} />
          <Tooltip formatter={(value: number) => formatCurrency(value)} />
          <Bar dataKey="totalCost" fill="#9333ea" name="Total Cost" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
