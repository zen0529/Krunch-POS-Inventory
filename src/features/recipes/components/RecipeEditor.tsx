import { useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Trash2, Plus } from 'lucide-react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { recipeSchema, type RecipeInput } from '../schemas';
import { useSaveRecipe } from '../hooks/use-recipes';
import type { RecipeChoices, RecipeDetail } from '../types';

export function RecipeEditor({
  access,
  choices,
  initial,
  clone = false,
  onSaved,
}: {
  access: StoreAccess;
  choices: RecipeChoices;
  initial?: RecipeDetail;
  clone?: boolean;
  onSaved: () => void;
}) {
  const [id] = useState(() =>
    initial && !clone ? initial.id : crypto.randomUUID(),
  );
  const [revision] = useState(initial && !clone ? initial.revision : 0);
  const mutation = useSaveRecipe(access);
  const form = useForm<RecipeInput>({
    resolver: zodResolver(recipeSchema),
    defaultValues: initial
      ? {
          kind: initial.kind as RecipeInput['kind'],
          targetId: initial.target_variant_id ?? initial.output_item_id ?? '',
          name: initial.name,
          yield: String(initial.yield_base_qty),
          lines: initial.lines.map((line) => ({
            itemId: line.input_item_id ?? '',
            quantity: String(line.entered_qty),
            unit: line.entered_unit ?? '',
          })),
        }
      : {
          kind: 'sale',
          targetId: '',
          name: '',
          yield: '1',
          lines: [{ itemId: '', quantity: '', unit: '' }],
        },
  });
  const fields = useFieldArray({ control: form.control, name: 'lines' });
  const kind = useWatch({ control: form.control, name: 'kind' });
  const lines = useWatch({ control: form.control, name: 'lines' });
  const locked =
    mutation.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <form
      className="space-y-5"
      onSubmit={form.handleSubmit((input) =>
        mutation.mutate(
          {
            storeId: access.storeId,
            key: crypto.randomUUID(),
            id,
            revision,
            input,
          },
          { onSuccess: onSaved },
        ),
      )}
    >
      <fieldset disabled={locked} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Recipe name
            <Input {...form.register('name')} />
            <span className="text-sm text-danger">
              {form.formState.errors.name?.message}
            </span>
          </label>
          <label>
            Recipe kind
            <Select
              aria-label="Recipe kind"
              {...form.register('kind')}
              onChange={(event) => {
                form.setValue(
                  'kind',
                  event.target.value as RecipeInput['kind'],
                );
                form.setValue('targetId', '');
              }}
            >
              <option value="sale">Sale</option>
              <option value="production">Production</option>
            </Select>
          </label>
          <label>
            Recipe target
            <Select aria-label="Recipe target" {...form.register('targetId')}>
              <option value="">Select target</option>
              {kind === 'sale'
                ? choices.variants.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.products.name} · {row.name} · {row.flavor}
                    </option>
                  ))
                : choices.items
                    .filter((row) => row.type === 'prepared')
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.name} ({row.base_unit})
                      </option>
                    ))}
            </Select>
            <span className="text-sm text-danger">
              {form.formState.errors.targetId?.message}
            </span>
          </label>
          <label>
            Standard yield ({kind === 'sale' ? 'servings' : 'output base units'}
            )
            <Input
              aria-label="Standard yield"
              inputMode="decimal"
              {...form.register('yield')}
            />
            <span className="text-sm text-danger">
              {form.formState.errors.yield?.message}
            </span>
          </label>
        </div>
        <h3 className="font-semibold">Ingredients and packaging</h3>
        {fields.fields.map((field, index) => {
          const item = choices.items.find(
            (row) => row.id === lines[index]?.itemId,
          );
          return (
            <div
              key={field.id}
              className="grid items-start gap-3 rounded-lg border border-border p-3 sm:grid-cols-[2fr_1fr_1fr_auto]"
            >
              <label>
                Ingredient {index + 1}
                <Select
                  aria-label={`Ingredient ${index + 1}`}
                  {...form.register(`lines.${index}.itemId`)}
                  onChange={(event) => {
                    form.setValue(`lines.${index}.itemId`, event.target.value);
                    form.setValue(
                      `lines.${index}.unit`,
                      choices.items.find((row) => row.id === event.target.value)
                        ?.base_unit ?? '',
                    );
                  }}
                >
                  <option value="">Select item</option>
                  {choices.items.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name} ({row.base_unit})
                    </option>
                  ))}
                </Select>
                <span className="text-sm text-danger">
                  {form.formState.errors.lines?.[index]?.itemId?.message}
                </span>
              </label>
              <label>
                Quantity {index + 1}
                <Input
                  aria-label={`Ingredient quantity ${index + 1}`}
                  inputMode="decimal"
                  {...form.register(`lines.${index}.quantity`)}
                />
                <span className="text-sm text-danger">
                  {form.formState.errors.lines?.[index]?.quantity?.message}
                </span>
              </label>
              <label>
                Unit {index + 1}
                <Select
                  aria-label={`Ingredient unit ${index + 1}`}
                  {...form.register(`lines.${index}.unit`)}
                >
                  <option value="">Select unit</option>
                  {item && (
                    <option value={item.base_unit}>{item.base_unit}</option>
                  )}
                  {item?.item_unit_conversions.map((unit) => (
                    <option key={unit.label} value={unit.label}>
                      {unit.label}
                    </option>
                  ))}
                </Select>
                <span className="text-sm text-danger">
                  {form.formState.errors.lines?.[index]?.unit?.message}
                </span>
              </label>
              <Button
                variant="ghost"
                type="button"
                aria-label={`Remove ingredient ${index + 1}`}
                disabled={fields.fields.length === 1}
                onClick={() => fields.remove(index)}
              >
                <Trash2 size={18} />
              </Button>
            </div>
          );
        })}
        <p className="text-danger">
          {form.formState.errors.lines?.root?.message ??
            form.formState.errors.lines?.message}
        </p>
        <Button
          variant="outline"
          type="button"
          disabled={fields.fields.length >= 100}
          onClick={() => fields.append({ itemId: '', quantity: '', unit: '' })}
        >
          <Plus size={18} />
          Add ingredient
        </Button>
        <p className="text-sm text-muted-foreground">
          Prepared ingredients are consumed from prepared stock. Save the draft
          to review normalized quantities and current costs before activation.
        </p>
        <div>
          <Button>Save recipe draft</Button>
        </div>
      </fieldset>
      <CommandFeedback
        error={mutation.error}
        retry={() => {
          if (mutation.variables)
            mutation.mutate(mutation.variables, { onSuccess: onSaved });
        }}
      />
    </form>
  );
}
