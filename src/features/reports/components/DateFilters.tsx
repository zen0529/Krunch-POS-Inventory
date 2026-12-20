import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { reportRange } from '../utils/reports';
import type { ReportRange } from '../types';
export function DateFilters({
  range,
  onChange,
}: {
  range: ReportRange;
  onChange: (range: ReportRange) => void;
}) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <label>
        Quick dates
        <Select
          aria-label="Quick dates"
          defaultValue=""
          onChange={(event) => {
            if (event.target.value)
              onChange(
                reportRange(
                  event.target.value as Parameters<typeof reportRange>[0],
                ),
              );
          }}
        >
          <option value="">Choose dates</option>
          <option value="today">Today</option>
          <option value="yesterday">Yesterday</option>
          <option value="7days">Last 7 days</option>
          <option value="month">This month</option>
        </Select>
      </label>
      <label>
        From
        <Input
          type="date"
          required
          value={range.from}
          onChange={(event) => onChange({ ...range, from: event.target.value })}
        />
      </label>
      <label>
        Through (inclusive)
        <Input
          type="date"
          required
          min={range.from}
          value={range.through}
          onChange={(event) =>
            onChange({ ...range, through: event.target.value })
          }
        />
      </label>
      <p className="py-2 text-sm text-muted-foreground">Asia/Manila</p>
    </div>
  );
}
