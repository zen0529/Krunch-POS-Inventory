import { useState } from 'react';
import type { StoreAccess } from '@/features/auth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { CommandFeedback } from '@/components/shared/CommandFeedback';
import { CommandError } from '@/lib/command';
import { useActivateRecipe, useRetireRecipe } from '../hooks/use-recipes';
import type { RecipeDetail } from '../types';

export function RecipeActions({
  access,
  recipe,
}: {
  access: StoreAccess;
  recipe: RecipeDetail;
}) {
  const [reason, setReason] = useState('');
  const activate = useActivateRecipe(access);
  const retire = useRetireRecipe(access);
  const locked =
    activate.isPending ||
    retire.isPending ||
    [activate.error, retire.error].some(
      (error) => error instanceof CommandError && error.uncertain,
    );
  return (
    <section className="space-y-4">
      {recipe.status === 'draft' && (
        <Button
          disabled={locked}
          onClick={() => {
            if (
              window.confirm(
                'Activate this recipe version? It will replace the current version for this target and become immutable.',
              )
            )
              activate.mutate({
                storeId: access.storeId,
                key: crypto.randomUUID(),
                id: recipe.id,
                revision: recipe.revision,
              });
          }}
        >
          Activate recipe
        </Button>
      )}
      {recipe.status === 'active' && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (
              window.confirm(
                'Retire this recipe? Its target will require another active recipe for future use.',
              )
            )
              retire.mutate({
                storeId: access.storeId,
                key: crypto.randomUUID(),
                id: recipe.id,
                reason,
              });
          }}
        >
          <label>
            Retirement reason
            <Input
              value={reason}
              required
              maxLength={1000}
              disabled={locked}
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
          <Button variant="outline" disabled={locked}>
            Retire recipe
          </Button>
        </form>
      )}
      <CommandFeedback
        error={activate.error}
        retry={() => {
          if (activate.variables) activate.mutate(activate.variables);
        }}
      />
      <CommandFeedback
        error={retire.error}
        retry={() => {
          if (retire.variables) retire.mutate(retire.variables);
        }}
      />
    </section>
  );
}
