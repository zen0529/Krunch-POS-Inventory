import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { itemSchema, type ItemInput } from '../schemas';
import { useSaveItem } from '../hooks/use-inventory';

export function ItemEditor({
  access,
  itemId,
  initial,
  posted,
  onSaved,
}: {
  access: StoreAccess;
  itemId?: string;
  initial?: ItemInput;
  posted?: boolean;
  onSaved: (id: string) => void;
}) {
  const [id] = useState(() => itemId ?? crypto.randomUUID());
  const mutation = useSaveItem(access);
  const form = useForm<ItemInput>({
    resolver: zodResolver(itemSchema),
    defaultValues: initial ?? {
      name: '',
      sku: '',
      type: 'raw',
      baseUnit: 'g',
      reorderPoint: '0',
      active: true,
      conversions: [],
    },
  });
  const units = useFieldArray({ control: form.control, name: 'conversions' });
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((item) =>
        mutation.mutate(
          { storeId: access.storeId, itemId: id, item },
          {
            onSuccess: (saved) => {
              toast.success('Inventory item saved.');
              onSaved(saved);
            },
          },
        ),
      )}
    >
      <fieldset disabled={mutation.isPending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Name
            <Input {...form.register('name')} />
            <span className="text-sm text-danger">
              {form.formState.errors.name?.message}
            </span>
          </label>
          <label>
            SKU
            <Input {...form.register('sku')} />
            <span className="text-sm text-danger">
              {form.formState.errors.sku?.message}
            </span>
          </label>
          <label>
            Item type
            <Select {...form.register('type')}>
              <option value="raw">Raw ingredient</option>
              <option value="prepared">Prepared stock</option>
              <option value="packaging">Packaging</option>
            </Select>
          </label>
          <label>
            Base unit
            <Select {...form.register('baseUnit')} disabled={posted}>
              <option value="g">Grams (g)</option>
              <option value="mL">Milliliters (mL)</option>
              <option value="pcs">Pieces (pcs)</option>
            </Select>
          </label>
          <label>
            Reorder point (base units)
            <Input inputMode="decimal" {...form.register('reorderPoint')} />
            <span className="text-sm text-danger">
              {form.formState.errors.reorderPoint?.message}
            </span>
          </label>
          <label className="flex items-center gap-3">
            <input type="checkbox" {...form.register('active')} />
            Active item
          </label>
        </div>
        <p className="text-sm text-muted-foreground">
          Base units lock after the first movement. Archive requires zero stock.
          Configure measured pack/bottle sizes; kg and L use 1000 compatible
          base units.
        </p>
        <h3 className="font-semibold">Purchase unit conversions</h3>
        {units.fields.map((unit, index) => (
          <div
            key={unit.id}
            className="grid grid-cols-[1fr_1fr_auto] items-start gap-2"
          >
            <label>
              Unit label
              <Input {...form.register(`conversions.${index}.label`)} />
              <span className="text-sm text-danger">
                {form.formState.errors.conversions?.[index]?.label?.message}
              </span>
            </label>
            <label>
              Base units per unit
              <Input
                inputMode="decimal"
                {...form.register(`conversions.${index}.factor`)}
              />
              <span className="text-sm text-danger">
                {form.formState.errors.conversions?.[index]?.factor?.message}
              </span>
            </label>
            <Button
              type="button"
              variant="ghost"
              aria-label={`Remove unit ${index + 1}`}
              onClick={() => units.remove(index)}
            >
              <Trash2 size={18} />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          onClick={() => units.append({ label: '', factor: '' })}
        >
          <Plus size={18} />
          Add conversion
        </Button>
        {mutation.error && (
          <p role="alert" className="text-danger">
            {mutation.error.message}
          </p>
        )}
        <div>
          <Button>{mutation.isPending ? 'Saving…' : 'Save item'}</Button>
        </div>
      </fieldset>
    </form>
  );
}
