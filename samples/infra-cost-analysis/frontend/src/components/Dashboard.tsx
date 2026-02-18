import { useState } from 'react';
import DateRangeFilter from './DateRangeFilter';
import SummaryCards from './SummaryCards';
import CostOverTimeChart from './CostOverTimeChart';
import CostByServiceChart from './CostByServiceChart';
import CostByRegionChart from './CostByRegionChart';
import CostByAccountChart from './CostByAccountChart';
import TopResourcesTable from './TopResourcesTable';

export default function Dashboard() {
  const [startMonth, setStartMonth] = useState('202509');
  const [endMonth, setEndMonth] = useState('202602');

  return (
    <div className="dashboard">
      <DateRangeFilter
        startMonth={startMonth}
        endMonth={endMonth}
        onStartChange={setStartMonth}
        onEndChange={setEndMonth}
      />
      <SummaryCards startMonth={startMonth} endMonth={endMonth} />
      <div className="chart-grid">
        <CostOverTimeChart startMonth={startMonth} endMonth={endMonth} />
        <CostByServiceChart startMonth={startMonth} endMonth={endMonth} />
      </div>
      <div className="chart-grid">
        <CostByRegionChart startMonth={startMonth} endMonth={endMonth} />
        <CostByAccountChart startMonth={startMonth} endMonth={endMonth} />
      </div>
      <TopResourcesTable startMonth={startMonth} endMonth={endMonth} />
    </div>
  );
}
