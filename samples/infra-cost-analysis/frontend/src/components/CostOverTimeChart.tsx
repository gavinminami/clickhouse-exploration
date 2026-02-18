import { useQuery } from '@apollo/client';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { COST_OVER_TIME } from '../graphql/queries';
import { formatCurrency, formatMonth } from '../lib/formatters';

interface MonthlyCost {
  month: string;
  totalCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function CostOverTimeChart({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ costOverTime: MonthlyCost[] }>(COST_OVER_TIME, {
    variables: { startMonth, endMonth },
  });

  if (loading) return <div className="chart-card loading">Loading...</div>;
  if (error) return <div className="chart-card error">Error: {error.message}</div>;
  if (!data) return null;

  const chartData = data.costOverTime.map((d) => ({
    ...d,
    label: formatMonth(d.month),
  }));

  return (
    <div className="chart-card">
      <h3>Cost Over Time</h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="label" />
          <YAxis tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
          <Tooltip formatter={(value: number) => formatCurrency(value)} />
          <Line
            type="monotone"
            dataKey="totalCost"
            stroke="#2563eb"
            strokeWidth={2}
            dot={{ r: 4 }}
            name="Total Cost"
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
