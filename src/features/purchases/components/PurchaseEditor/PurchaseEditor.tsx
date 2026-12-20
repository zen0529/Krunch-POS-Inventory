import { useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { useSuppliers } from '@/features/suppliers';
import { useInventory } from '@/features/inventory';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { purchaseSchema, type PurchaseInput } from '../../schemas';
import { useSavePurchase } from '../../hooks/use-purchases';
import { PurchaseLine } from './PurchaseLine';

export function PurchaseEditor({
  access,
  id,
  version = 0,
  initial,
  onSaved,
}: {
  access: StoreAccess;
  id?: string;
  version?: number;
  initial?: PurchaseInput;
  onSaved: (id: string) => void;
}) {
  const [purchaseId] = useState(() => id ?? crypto.randomUUID());
  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierPage, setSupplierPage] = useState(0);
  const [itemSearch, setItemSearch] = useState('');
  const [itemPage, setItemPage] = useState(0);
  const suppliers = useSuppliers(access, supplierSearch, supplierPage);
  const items = useInventory(access, {
    search: itemSearch,
    page: itemPage,
    active: true,
    status: '',
    type: '',
    sort: 'name',
    ascending: true,
  });
  const mutation = useSavePurchase(access);
  const form = useForm<PurchaseInput>({
    resolver: zodResolver(purchaseSchema),
    defaultValues: initial ?? {
      supplierId: '',
      reference: '',
      receiptDate: new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Manila',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date()),
      notes: '',
      lines: [],
    },
  });
  const lines = useFieldArray({ control: form.control, name: 'lines' });
  return (
    <form
      className="space-y-4"
      onSubmit={form.handleSubmit((purchase) =>
        mutation.mutate(
          { storeId: access.storeId, purchaseId, version, purchase },
          {
            onSuccess: (id) => {
              toast.success('Purchase draft saved.');
              onSaved(id);
            },
          },
        ),
      )}
    >
      <fieldset disabled={mutation.isPending} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Find supplier
            <Input
              value={supplierSearch}
              onChange={(event) => {
                setSupplierSearch(event.target.value);
                setSupplierPage(0);
              }}
            />
          </label>
          <label>
            Supplier
            <Select {...form.register('supplierId')}>
              <option value="">Select supplier</option>
              {initial &&
                !suppliers.data?.rows.some(
                  (s) => s.id === initial.supplierId,
                ) && <option value={initial.supplierId}>Saved supplier</option>}
              {suppliers.data?.rows.map((supplier) => (
                <option key={supplier.id} value={supplier.id}>
                  {supplier.name}
                </option>
              ))}
            </Select>
            <span className="text-sm text-danger">
              {form.formState.errors.supplierId?.message}
            </span>
          </label>
        </div>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={!supplierPage}
            onClick={() => setSupplierPage(supplierPage - 1)}
          >
            Previous suppliers
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={
              !suppliers.data || (supplierPage + 1) * 20 >= suppliers.data.total
            }
            onClick={() => setSupplierPage(supplierPage + 1)}
          >
            More suppliers
          </Button>
        </div>
        {suppliers.error && <p role="alert">{suppliers.error.message}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            Invoice / reference
            <Input {...form.register('reference')} />
            <span className="text-sm text-danger">
              {form.formState.errors.reference?.message}
            </span>
          </label>
          <label>
            Receipt date (metadata)
            <Input type="date" {...form.register('receiptDate')} />
            <span className="text-sm text-danger">
              {form.formState.errors.receiptDate?.message}
            </span>
          </label>
        </div>
        <p className="text-sm text-muted-foreground">
          Stock posts at the time of confirmation. Selecting a receipt date does
          not backdate inventory.
        </p>
        <label>
          Notes
          <Input {...form.register('notes')} />
          <span className="text-sm text-danger">
            {form.formState.errors.notes?.message}
          </span>
        </label>
        <h3 className="font-semibold">Purchase items</h3>
        <label>
          Find ingredient
          <Input
            value={itemSearch}
            onChange={(event) => {
              setItemSearch(event.target.value);
              setItemPage(0);
            }}
          />
        </label>
        <label>
          Add ingredient
          <Select
            value=""
            onChange={(event) => {
              const item = items.data?.rows.find(
                (i) => i.id === event.target.value,
              );
              if (item)
                lines.append({
                  itemId: item.id,
                  quantity: '',
                  unit: item.base_unit,
                  cost: '',
                  zeroAcknowledged: false,
                });
            }}
          >
            <option value="">Select an item to add</option>
            {items.data?.rows.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </Select>
        </label>
        <div className="flex gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={!itemPage}
            onClick={() => setItemPage(itemPage - 1)}
          >
            Previous ingredients
          </Button>
          <Button
            type="button"
            variant="ghost"
            disabled={!items.data || (itemPage + 1) * 20 >= items.data.total}
            onClick={() => setItemPage(itemPage + 1)}
          >
            More ingredients
          </Button>
        </div>
        {items.error && <p role="alert">{items.error.message}</p>}
        {lines.fields.map((line, index) => (
          <PurchaseLine
            key={line.id}
            access={access}
            itemId={line.itemId}
            index={index}
            form={form}
            remove={() => lines.remove(index)}
          />
        ))}
        <p className="text-sm text-danger">
          {form.formState.errors.lines?.root?.message ??
            form.formState.errors.lines?.message}
        </p>
        {mutation.error && (
          <p role="alert" className="text-danger">
            {mutation.error.message}
          </p>
        )}
        <Button>{mutation.isPending ? 'Saving…' : 'Save draft'}</Button>
      </fieldset>
    </form>
  );
}
