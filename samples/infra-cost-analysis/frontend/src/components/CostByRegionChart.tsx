import { useQuery } from '@apollo/client';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { COST_BY_REGION } from '../graphql/queries';
import { formatCurrency } from '../lib/formatters';

interface RegionCost {
  region: string;
  totalCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function CostByRegionChart({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ costByRegion: RegionCost[] }>(COST_BY_REGION, {
    variables: { startMonth, endMonth },
  });

  if (loading) return <div className="chart-card loading">Loading...</div>;
  if (error) return <div className="chart-card error">Error: {error.message}</div>;
  if (!data) return null;

  return (
    <div className="chart-card">
      <h3>Cost by Region</h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data.costByRegion} layout="vertical">
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis type="number" tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
          <YAxis type="category" dataKey="region" width={120} />
          <Tooltip formatter={(value: number) => formatCurrency(value)} />
          <Bar dataKey="totalCost" fill="#16a34a" name="Total Cost" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
