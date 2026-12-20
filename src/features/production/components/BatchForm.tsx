import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { StoreAccess } from '@/features/auth';
import type { RecipeDetail } from '@/features/recipes';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { batchSchema, type BatchInput } from '../schemas';
import type { usePostBatch } from '../hooks/use-production';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
export function BatchForm({
  access,
  recipe,
  mutation,
  onSaved,
}: {
  access: StoreAccess;
  recipe: RecipeDetail;
  mutation: ReturnType<typeof usePostBatch>;
  onSaved: () => void;
}) {
  const form = useForm<BatchInput>({
    resolver: zodResolver(batchSchema),
    defaultValues: {
      recipeId: recipe.id,
      plannedQty: String(recipe.yield_base_qty),
      actualYield: String(recipe.yield_base_qty),
      status: 'posted',
      reason: '',
      inputs: recipe.lines.map((line) => ({
        itemId: line.input_item_id ?? '',
        quantity: String(line.base_qty),
      })),
    },
  });
  const inputs = useWatch({ control: form.control, name: 'inputs' });
  const planned = useWatch({ control: form.control, name: 'plannedQty' });
  const known = recipe.lines.every((line) => line.cost_known);
  const estimate = recipe.lines.reduce(
    (sum, line, index) =>
      sum + Number(line.unit_cost) * Number(inputs[index]?.quantity ?? 0),
    0,
  );
  const enough = recipe.lines.every(
    (line, index) =>
      Number(line.on_hand) >= Number(inputs[index]?.quantity ?? 0),
  );
  const locked = mutation.locked;
  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((input) => {
        if (
          window.confirm(
            'Post measured production? Input stock will be consumed and this batch will be immutable.',
          )
        )
          mutation.mutate(
            { storeId: access.storeId, key: crypto.randomUUID(), input },
            { onSuccess: onSaved },
          );
      })}
    >
      <fieldset disabled={locked} className="space-y-4">
        <p>
          {recipe.name} · Version {recipe.version} · Output in{' '}
          {recipe.output_unit_snapshot}
        </p>
        <label className="block">
          Planned yield
          <Input inputMode="decimal" {...form.register('plannedQty')} />
          <span className="text-sm text-danger">
            {form.formState.errors.plannedQty?.message}
          </span>
        </label>
        <Button
          type="button"
          variant="outline"
          onClick={() =>
            recipe.lines.forEach((line, index) =>
              form.setValue(
                `inputs.${index}.quantity`,
                (
                  (Number(line.base_qty) * Number(planned)) /
                  recipe.yield_base_qty
                ).toFixed(6),
                { shouldValidate: true },
              ),
            )
          }
        >
          Use expected inputs
        </Button>
        <h3 className="font-semibold">Actual inputs consumed</h3>
        {recipe.lines.map((line, index) => (
          <label key={line.input_item_id} className="block">
            {line.item_name} ({line.base_unit_snapshot})
            <Input
              aria-label={`Actual ${line.item_name}`}
              inputMode="decimal"
              {...form.register(`inputs.${index}.quantity`)}
            />
            <span className="text-sm text-muted-foreground">
              On hand: {line.on_hand} · Expected:{' '}
              {(
                (Number(line.base_qty) * Number(planned)) /
                recipe.yield_base_qty
              ).toFixed(6)}
            </span>
            <span className="block text-sm text-danger">
              {form.formState.errors.inputs?.[index]?.quantity?.message}
            </span>
          </label>
        ))}
        <label className="block">
          Batch result
          <Select
            aria-label="Batch result"
            {...form.register('status')}
            onChange={(event) => {
              form.setValue(
                'status',
                event.target.value as BatchInput['status'],
              );
              if (event.target.value === 'failed')
                form.setValue('actualYield', '0');
            }}
          >
            <option value="posted">Usable output</option>
            <option value="failed">Fully failed — wastage only</option>
          </Select>
        </label>
        <label className="block">
          Actual measured output
          <Input inputMode="decimal" {...form.register('actualYield')} />
          <span className="text-sm text-danger">
            {form.formState.errors.actualYield?.message}
          </span>
        </label>
        <label className="block">
          Batch notes / reason
          <Input {...form.register('reason')} />
          <span className="text-sm text-danger">
            {form.formState.errors.reason?.message}
          </span>
        </label>
        <p className="rounded-lg bg-surface-muted p-4">
          Estimated input cost:{' '}
          <strong>
            {known && Number.isFinite(estimate)
              ? peso.format(estimate)
              : 'Unknown'}
          </strong>
        </p>
        {!enough && (
          <p role="alert" className="text-danger">
            Current stock is insufficient for these measured inputs. Refresh or
            receive stock before posting.
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          A failed batch consumes inputs as wastage and creates no output. For a
          usable batch, all input cost is allocated to measured output. Final
          cost is checked when posted.
        </p>
        <Button>Post batch</Button>
      </fieldset>
    </form>
  );
}
