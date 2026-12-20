import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Tables } from '@/types/database';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { productSchema, type ProductInput } from '../schemas';
import { useProductImageUpload, useSaveProduct } from '../hooks/use-catalog';
import type { MenuProduct } from '../types';
import { VariantEditor } from './VariantEditor';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
export function ProductEditor({
  access,
  categories,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  categories: Tables<'categories'>[];
  initial?: MenuProduct;
  onSaved: () => void;
}) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [version] = useState(initial?.version ?? 0);
  const [variant, setVariant] = useState<
    Tables<'product_variants'> | 'new' | null
  >(null);
  const [preview, setPreview] = useState(initial?.imageUrl ?? '');
  const form = useForm<ProductInput>({
    resolver: zodResolver(productSchema),
    defaultValues: initial
      ? {
          categoryId: initial.category_id,
          name: initial.name,
          description: initial.description,
          imagePath: initial.image_path,
          active: initial.active,
        }
      : {
          categoryId: '',
          name: '',
          description: '',
          imagePath: '',
          active: true,
        },
  });
  const mutation = useSaveProduct(access);
  const upload = useProductImageUpload();
  const locked =
    mutation.isPending ||
    (mutation.error instanceof CommandError && mutation.error.uncertain);
  return (
    <div className="space-y-6">
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((input) =>
          mutation.mutate(
            {
              storeId: access.storeId,
              key: crypto.randomUUID(),
              id,
              version,
              input,
            },
            { onSuccess: onSaved },
          ),
        )}
      >
        <fieldset
          disabled={locked || upload.isPending}
          className="grid gap-4 sm:grid-cols-2"
        >
          {preview && (
            <img
              src={preview}
              alt="Product preview"
              className="h-40 w-full rounded-lg object-cover sm:col-span-2"
            />
          )}
          <label>
            Product name
            <Input {...form.register('name')} />
            <span className="text-sm text-danger">
              {form.formState.errors.name?.message}
            </span>
          </label>
          <label>
            Category
            <Select aria-label="Category" {...form.register('categoryId')}>
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                  {category.active ? '' : ' (archived)'}
                </option>
              ))}
            </Select>
            <span className="text-sm text-danger">
              {form.formState.errors.categoryId?.message}
            </span>
          </label>
          <label className="sm:col-span-2">
            Description
            <Input {...form.register('description')} />
            <span className="text-sm text-danger">
              {form.formState.errors.description?.message}
            </span>
          </label>
          <label className="sm:col-span-2">
            Product photo (public)
            <Input
              type="file"
              aria-label="Product photo (public)"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file)
                  upload.mutate(
                    { storeId: access.storeId, productId: id, file },
                    {
                      onSuccess: (image) => {
                        form.setValue('imagePath', image.path, {
                          shouldDirty: true,
                        });
                        setPreview(image.url);
                      },
                    },
                  );
              }}
            />
            <span className="text-sm text-muted-foreground">
              JPEG, PNG or WebP, up to 5 MB. Product photos are publicly
              viewable.
            </span>
          </label>
          {preview && (
            <Button
              variant="outline"
              type="button"
              onClick={() => {
                form.setValue('imagePath', '');
                setPreview('');
              }}
            >
              Remove photo
            </Button>
          )}
          <label className="flex items-center gap-3">
            <input type="checkbox" {...form.register('active')} />
            Active product
          </label>
          <Button className="justify-self-start">Save product</Button>
        </fieldset>
        {upload.isPending && <p role="status">Uploading photo…</p>}
        {upload.error && (
          <p role="alert" className="text-danger">
            {upload.error.message}
          </p>
        )}
        <CommandFeedback
          error={mutation.error}
          retry={() => {
            if (mutation.variables)
              mutation.mutate(mutation.variables, { onSuccess: onSaved });
          }}
        />
      </form>
      {initial ? (
        <section className="space-y-4 border-t border-border pt-5">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold">Variants</h2>
            <Button
              variant="outline"
              disabled={locked}
              onClick={() => setVariant('new')}
            >
              Add variant
            </Button>
          </div>
          {initial.product_variants.length === 0 && (
            <p>
              No variants yet. Configure a measured portion and selling price.
            </p>
          )}
          {initial.product_variants.map((row) => (
            <div
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-surface-muted p-3"
            >
              <span>
                {row.name} · {row.flavor} · {peso.format(row.price_minor / 100)}
                {row.active ? '' : ' · Archived'}
              </span>
              <Button
                variant="outline"
                disabled={locked}
                onClick={() => setVariant(row)}
              >
                Edit variant {row.name}
              </Button>
            </div>
          ))}
          {variant && (
            <VariantEditor
              key={
                variant === 'new' ? 'new' : `${variant.id}-${variant.version}`
              }
              access={access}
              productId={id}
              initial={variant === 'new' ? undefined : variant}
              onSaved={() => setVariant(null)}
            />
          )}
        </section>
      ) : (
        <p className="text-sm text-muted-foreground">
          Save this product to configure its variants and prices.
        </p>
      )}
    </div>
  );
}
