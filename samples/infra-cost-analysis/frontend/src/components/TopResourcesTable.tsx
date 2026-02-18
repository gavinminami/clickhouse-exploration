import { useQuery } from '@apollo/client';
import { TOP_RESOURCES } from '../graphql/queries';
import { formatCurrency } from '../lib/formatters';

interface ResourceCost {
  resourceId: string;
  service: string;
  accountId: string;
  region: string;
  totalCost: number;
}

interface Props {
  startMonth: string;
  endMonth: string;
}

export default function TopResourcesTable({ startMonth, endMonth }: Props) {
  const { data, loading, error } = useQuery<{ topResources: ResourceCost[] }>(TOP_RESOURCES, {
    variables: { startMonth, endMonth, limit: 20 },
  });

  if (loading) return <div className="chart-card loading">Loading...</div>;
  if (error) return <div className="chart-card error">Error: {error.message}</div>;
  if (!data) return null;

  return (
    <div className="chart-card full-width">
      <h3>Top Resources by Cost</h3>
      <div className="table-wrapper">
        <table>
          <thead>
            <tr>
              <th>Resource ID</th>
              <th>Service</th>
              <th>Account</th>
              <th>Region</th>
              <th className="text-right">Total Cost</th>
            </tr>
          </thead>
          <tbody>
            {data.topResources.map((r) => (
              <tr key={r.resourceId}>
                <td className="resource-id">{r.resourceId}</td>
                <td>{r.service}</td>
                <td>{r.accountId}</td>
                <td>{r.region}</td>
                <td className="text-right">{formatCurrency(r.totalCost)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
