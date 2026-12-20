import { useState } from 'react';
import { Link, useOutletContext } from 'react-router';
import { ImageOff, Plus } from 'lucide-react';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { useCategories, useProducts } from '../hooks/use-catalog';
import { CategoryEditor } from '../components/CategoryEditor';
import { ProductEditor } from '../components/ProductEditor';
import type { MenuFilters } from '../types';

const peso = new Intl.NumberFormat('en-PH', {
  style: 'currency',
  currency: 'PHP',
});
export function MenuPage() {
  const access = useOutletContext<StoreAccess>();
  return access.role === 'owner' ? (
    <OwnerMenu access={access} />
  ) : (
    <main className="p-6">
      <h1 className="text-2xl font-bold">Owner access required</h1>
      <Link to="/">Return to workspace</Link>
    </main>
  );
}
function OwnerMenu({ access }: { access: StoreAccess }) {
  const [tab, setTab] = useState<'products' | 'categories'>('products');
  const [filters, setFilters] = useState<MenuFilters>({
    search: '',
    categoryId: '',
    status: 'active',
    page: 0,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const categories = useCategories(access);
  const products = useProducts(access, filters);
  const product = products.data?.rows.find((row) => row.id === selected);
  const category = categories.data?.find((row) => row.id === selected);
  const close = () => setSelected(null);
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Menu</h1>
          <p className="mt-2 text-muted-foreground">
            Configure products, measured portions and selling prices.
          </p>
        </div>
        <Button
          disabled={
            !categories.data ||
            (tab === 'products' && !categories.data.some((row) => row.active))
          }
          onClick={() => setSelected('new')}
        >
          <Plus size={18} />
          Add {tab === 'products' ? 'product' : 'category'}
        </Button>
      </header>
      <div className="flex gap-3" aria-label="Menu sections">
        {(['products', 'categories'] as const).map((value) => (
          <Button
            key={value}
            variant={tab === value ? 'default' : 'outline'}
            aria-pressed={tab === value}
            onClick={() => {
              setTab(value);
              close();
            }}
          >
            {value === 'products' ? 'Products' : 'Categories'}
          </Button>
        ))}
      </div>
      {tab === 'products' && (
        <div className="grid gap-3 sm:grid-cols-3">
          <label>
            Search products
            <Input
              value={filters.search}
              onChange={(event) => {
                setFilters({ ...filters, search: event.target.value, page: 0 });
                close();
              }}
            />
          </label>
          <label>
            Filter category
            <Select
              value={filters.categoryId}
              onChange={(event) => {
                setFilters({
                  ...filters,
                  categoryId: event.target.value,
                  page: 0,
                });
                close();
              }}
            >
              <option value="">All categories</option>
              {categories.data?.map((row) => (
                <option key={row.id} value={row.id}>
                  {row.name}
                </option>
              ))}
            </Select>
          </label>
          <label>
            Product status
            <Select
              aria-label="Product status"
              value={filters.status}
              onChange={(event) => {
                setFilters({
                  ...filters,
                  status: event.target.value as MenuFilters['status'],
                  page: 0,
                });
                close();
              }}
            >
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </Select>
          </label>
        </div>
      )}
      {(categories.isFetching ||
        (tab === 'products' && products.isFetching)) && (
        <p role="status">Refreshing menu…</p>
      )}
      {(categories.error || products.error) && (
        <div className="space-y-3">
          <p role="alert" className="text-danger">
            {categories.error?.message ?? products.error?.message}
          </p>
          <Button
            variant="outline"
            onClick={() => {
              void categories.refetch();
              void products.refetch();
            }}
          >
            Retry menu
          </Button>
        </div>
      )}
      {categories.data?.length === 0 && (
        <p>
          Add your first category, then create products and variants using your
          actual prices.
        </p>
      )}
      {tab === 'categories' && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {categories.data?.map((row) => (
            <section
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-5"
            >
              <div>
                <h2 className="font-semibold">{row.name}</h2>
                <p className="text-sm text-muted-foreground">
                  {row.active ? 'Active' : 'Archived'}
                </p>
              </div>
              <Button variant="outline" onClick={() => setSelected(row.id)}>
                Edit category {row.name}
              </Button>
            </section>
          ))}
        </div>
      )}
      {tab === 'products' && (
        <>
          {products.data?.rows.length === 0 && !!categories.data?.length && (
            <p>No matching products. Add a product or change the filters.</p>
          )}
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {products.data?.rows.map((row) => (
              <article
                key={row.id}
                className="space-y-3 rounded-xl border border-border bg-surface p-4"
              >
                {row.imageUrl ? (
                  <img
                    src={row.imageUrl}
                    alt={row.name}
                    className="h-44 w-full rounded-lg object-cover"
                  />
                ) : (
                  <div
                    className="flex h-44 items-center justify-center rounded-lg bg-surface-muted text-muted-foreground"
                    aria-label="No product photo"
                  >
                    <ImageOff size={32} />
                  </div>
                )}
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-lg font-bold">{row.name}</h2>
                  <span className="rounded-md bg-surface-muted px-2 py-1 text-xs">
                    {row.active ? 'Active' : 'Archived'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {row.description}
                </p>
                {row.product_variants.map((variant) => (
                  <div
                    key={variant.id}
                    className="flex justify-between gap-2 rounded-md bg-surface-muted p-2 text-sm"
                  >
                    <span>
                      {variant.name}
                      {variant.active ? '' : ' (archived)'}
                    </span>
                    <strong>{peso.format(variant.price_minor / 100)}</strong>
                  </div>
                ))}
                {!row.product_variants.length && (
                  <p className="text-sm text-muted-foreground">
                    No variants configured
                  </p>
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => setSelected(row.id)}
                >
                  Edit {row.name}
                </Button>
              </article>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <Button
              variant="outline"
              disabled={filters.page === 0 || products.isFetching}
              onClick={() => {
                setFilters({ ...filters, page: filters.page - 1 });
                close();
              }}
            >
              Previous
            </Button>
            <span>Page {filters.page + 1}</span>
            <Button
              variant="outline"
              disabled={
                products.isFetching ||
                !products.data ||
                (filters.page + 1) * 20 >= products.data.total
              }
              onClick={() => {
                setFilters({ ...filters, page: filters.page + 1 });
                close();
              }}
            >
              Next
            </Button>
          </div>
        </>
      )}
      {selected && (selected === 'new' || category || product) && (
        <section
          className="space-y-5 rounded-lg border border-border bg-surface p-5"
          aria-label="Menu editor"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-bold">
              {selected === 'new'
                ? `New ${tab === 'products' ? 'product' : 'category'}`
                : 'Edit menu item'}
            </h2>
            <Button variant="ghost" onClick={close}>
              Close editor
            </Button>
          </div>
          {tab === 'categories' ? (
            <CategoryEditor
              key={selected}
              access={access}
              initial={category}
              onSaved={() => {
                toast.success('Category saved');
                close();
              }}
            />
          ) : (
            <ProductEditor
              key={selected}
              access={access}
              categories={categories.data ?? []}
              initial={product}
              onSaved={() => {
                toast.success('Product saved');
                close();
              }}
            />
          )}
        </section>
      )}
    </main>
  );
}
