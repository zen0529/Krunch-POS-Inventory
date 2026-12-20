import type { UseFormReturn } from 'react-hook-form';
import type { StoreAccess } from '@/features/auth';
import { useInventoryItem } from '@/features/inventory';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { PurchaseInput } from '../../schemas';

export function PurchaseLine({
  access,
  itemId,
  index,
  form,
  remove,
}: {
  access: StoreAccess;
  itemId: string;
  index: number;
  form: UseFormReturn<PurchaseInput>;
  remove: () => void;
}) {
  const item = useInventoryItem(access, itemId);
  const errors = form.formState.errors.lines?.[index];
  return (
    <div className="space-y-3 rounded-md border border-border p-4">
      <div className="flex items-center justify-between gap-3">
        <h4 className="font-semibold">
          {item.data?.name ?? 'Loading ingredient…'}
        </h4>
        <Button type="button" variant="ghost" onClick={remove}>
          Remove line {index + 1}
        </Button>
      </div>
      {item.error && <p role="alert">{item.error.message}</p>}
      <p className="text-sm text-danger">{errors?.itemId?.message}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label>
          Quantity
          <Input
            inputMode="decimal"
            {...form.register(`lines.${index}.quantity`)}
          />
          <span className="text-sm text-danger">
            {errors?.quantity?.message}
          </span>
        </label>
        <label>
          Unit
          <Select {...form.register(`lines.${index}.unit`)}>
            {item.data && (
              <>
                <option value={item.data.base_unit}>
                  {item.data.base_unit}
                </option>
                {item.data.item_unit_conversions.map((unit) => (
                  <option key={unit.id} value={unit.label}>
                    {unit.label} ({unit.factor_to_base_unit}{' '}
                    {item.data.base_unit})
                  </option>
                ))}
              </>
            )}
          </Select>
        </label>
        <label>
          Line cost (PHP)
          <Input
            inputMode="decimal"
            {...form.register(`lines.${index}.cost`)}
          />
          <span className="text-sm text-danger">{errors?.cost?.message}</span>
        </label>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          {...form.register(`lines.${index}.zeroAcknowledged`)}
        />
        I acknowledge zero valuation if this line has no cost.
      </label>
    </div>
  );
}
