import { useQuery } from '@apollo/client';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { COST_BY_SERVICE } from '../graphql/queries';
import { formatCurrency } from '../lib/formatters';

const COLORS = [
  '#2563eb', '#dc2626', '#16a34a', '#ca8a04', '#9333ea',
  '#0891b2', '#e11d48', '#65a30d', '#6366f1', '#a3a3a3',
];

interface ServiceCost {
  service: string;
  productName: string;
  totalCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function CostByServiceChart({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ costByService: ServiceCost[] }>(COST_BY_SERVICE, {
    variables: { startMonth, endMonth },
  });

  if (loading) return <div className="chart-card loading">Loading...</div>;
  if (error) return <div className="chart-card error">Error: {error.message}</div>;
  if (!data) return null;

  // Show top 7, group rest as "Other"
  const sorted = [...data.costByService].sort((a, b) => b.totalCost - a.totalCost);
  const top = sorted.slice(0, 7);
  const rest = sorted.slice(7);
  const chartData = rest.length > 0
    ? [...top, { service: 'Other', productName: 'Other Services', totalCost: rest.reduce((s, r) => s + r.totalCost, 0) }]
    : top;

  return (
    <div className="chart-card">
      <h3>Cost by Service</h3>
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            dataKey="totalCost"
            nameKey="productName"
            cx="50%"
            cy="50%"
            outerRadius={100}
            label={({ productName, percent }) =>
              `${productName.length > 20 ? productName.slice(0, 20) + '...' : productName} ${(percent * 100).toFixed(1)}%`
            }
            labelLine={false}
          >
            {chartData.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(value: number) => formatCurrency(value)} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
