import { formatMonth } from '../lib/formatters';

const AVAILABLE_MONTHS = [
  '202509', '202510', '202511', '202512', '202601', '202602',
];

interface DateRangeFilterProps {
  startMonth: string;
  endMonth: string;
  onStartChange: (month: string) => void;
  onEndChange: (month: string) => void;
}

export default function DateRangeFilter({
  startMonth,
  endMonth,
  onStartChange,
  onEndChange,
}: DateRangeFilterProps) {
  return (
    <div className="date-range-filter">
      <label>
        From:
        <select value={startMonth} onChange={(e) => onStartChange(e.target.value)}>
          {AVAILABLE_MONTHS.map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </select>
      </label>
      <label>
        To:
        <select value={endMonth} onChange={(e) => onEndChange(e.target.value)}>
          {AVAILABLE_MONTHS.map((m) => (
            <option key={m} value={m}>
              {formatMonth(m)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
