import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useOutletContext, Link } from 'react-router';
import { toast } from 'sonner';
import type { StoreAccess } from '@/features/auth';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { staffSchema } from '../schemas';
import { useTeam } from '../hooks/use-team';

export function TeamPage() {
  const access = useOutletContext<StoreAccess>();
  if (access.role !== 'owner')
    return (
      <main className="p-6">
        <h1 className="text-2xl font-bold">Owner access required</h1>
        <Link className="underline" to="/">
          Return to workspace
        </Link>
      </main>
    );
  return <OwnerTeamPage access={access} />;
}
function OwnerTeamPage({ access }: { access: StoreAccess }) {
  const { query, mutation } = useTeam(access);
  const form = useForm({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      userId: '',
      displayName: '',
      active: true,
      reason: '',
      role: 'cashier' as const,
    },
  });
  return (
    <main className="space-y-6 p-5 sm:p-8">
      <header>
        <h1 className="text-3xl font-bold">Team access</h1>
        <p className="mt-2 text-muted-foreground">
          Configure cashier and kitchen access for confirmed Supabase Auth
          accounts.
        </p>
      </header>
      <section className="max-w-3xl space-y-4 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Store team</h2>
        {query.isPending && <p role="status">Loading team…</p>}
        {query.error && <p role="alert">{query.error.message}</p>}
        {query.data?.map((member) => (
          <div
            key={member.user_id}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-border py-3"
          >
            <div>
              <p className="font-semibold">{member.profiles.display_name}</p>
              <p className="text-sm capitalize text-muted-foreground">
                {member.role} · {member.active ? 'Active' : 'Inactive'}
              </p>
            </div>
            {member.role !== 'owner' && (
              <Button
                variant="outline"
                onClick={() =>
                  form.reset({
                    userId: member.user_id,
                    displayName: member.profiles.display_name,
                    active: !member.active,
                    reason: '',
                    role: member.role === 'kitchen' ? 'kitchen' : 'cashier',
                  })
                }
              >
                {member.active ? 'Deactivate' : 'Reactivate'}{' '}
                {member.profiles.display_name}
              </Button>
            )}
          </div>
        ))}
        <Button
          variant="outline"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {query.isFetching ? 'Refreshing…' : 'Refresh team'}
        </Button>
      </section>
      <section className="max-w-3xl space-y-4 rounded-lg border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Configure staff</h2>
        <p className="text-sm text-muted-foreground">
          First create and confirm the account in Supabase Auth administration.
          To reset credentials, staff can use Forgot password.
        </p>
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((input) =>
            mutation.mutate(
              { ...input, storeId: access.storeId },
              {
                onSuccess: () => {
                  toast.success('Team access saved.');
                  form.reset();
                },
              },
            ),
          )}
        >
          <label className="block">
            Staff role
            <select
              className="block min-h-11 w-full rounded-md border border-border bg-surface p-2"
              {...form.register('role')}
            >
              <option value="cashier">Cashier</option>
              <option value="kitchen">Kitchen</option>
            </select>
          </label>
          <div className="space-y-2">
            <label htmlFor="user-id">Auth user ID</label>
            <Input id="user-id" {...form.register('userId')} />
            <p className="text-sm text-danger">
              {form.formState.errors.userId?.message}
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="display-name">Display name for new profile</label>
            <Input id="display-name" {...form.register('displayName')} />
            <p className="text-sm text-danger">
              {form.formState.errors.displayName?.message}
            </p>
          </div>
          <label className="flex min-h-11 items-center gap-3">
            <input
              type="checkbox"
              className="size-5 accent-primary-solid"
              {...form.register('active')}
            />
            Active store access
          </label>
          <div className="space-y-2">
            <label htmlFor="reason">Reason</label>
            <Input id="reason" {...form.register('reason')} />
            <p className="text-sm text-danger">
              {form.formState.errors.reason?.message}
            </p>
          </div>
          {mutation.error && (
            <p role="alert" className="text-danger">
              {mutation.error.message}
            </p>
          )}
          <Button disabled={mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save staff access'}
          </Button>
        </form>
      </section>
    </main>
  );
}
