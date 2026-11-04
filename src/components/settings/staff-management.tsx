'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Crown, Info, Search, ShieldCheck, TriangleAlert, UserMinus, UserPlus, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Input, SearchField } from 'react-aria-components';
import { ReasonDialog } from '@/components/customers/dialogs';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Chip } from '@/components/ui/chip';
import { TextField } from '@/components/ui/field';
import { EmptyState, Notice, SkeletonRows } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { actionsClass } from '@/components/ui/actions';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, type Schemas } from '@/lib/api/client';
import { useMe } from '@/lib/auth';
import { day, firstName, maskPhone } from '@/lib/format';
import { SectionTitle } from './sections';

export const SUPERADMIN_EMAIL = 'megatronsworkstation@gmail.com';

export function isSuperAdminEmail(email?: string | null) {
  return !!email && email.trim().toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();
}

type AdminUser = Schemas['AdminUser'];

function AddStaffDialog({
  isOpen,
  onOpenChange,
  onPromoted,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onPromoted: () => void;
}) {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [reason, setReason] = useState('Granted staff access by superadmin');
  const roleMutation = $api.useMutation('post', '/v1/admin/users/{id}/role');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const searchResults = $api.useQuery(
    'get',
    '/v1/admin/users',
    {
      params: {
        query: {
          role: 'USER',
          status: 'ACTIVE',
          search: debouncedSearch,
          limit: 10,
        },
      },
    },
    {
      enabled: isOpen && debouncedSearch.length >= 2,
    },
  );

  const reset = () => {
    setSearch('');
    setDebouncedSearch('');
    setSelectedUser(null);
    setReason('Granted staff access by superadmin');
  };

  const handlePromote = async () => {
    if (!selectedUser) return;
    try {
      await roleMutation.mutateAsync({
        params: { path: { id: selectedUser.id } },
        body: { role: 'ADMIN', reason: reason.trim() || 'Granted staff access by superadmin' },
      });
      notifyDone(`${firstName(selectedUser.name)} is now a staff member`, 'They can now sign in to the staff console.');
      onPromoted();
      onOpenChange(false);
      reset();
    } catch (e) {
      notifyError("Couldn't add staff member", e as never);
    }
  };

  const items = searchResults.data?.items ?? [];

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
      title="Add staff member"
      description="Search for an active customer account to grant staff privileges to the workstation console."
      width={560}
      footer={
        selectedUser ? (
          <div className={actionsClass}>
            <Button onPress={() => setSelectedUser(null)}>Back to search</Button>
            <Button
              variant="primary"
              icon={ShieldCheck}
              isPending={roleMutation.isPending}
              onPress={handlePromote}
            >
              Confirm & make staff
            </Button>
          </div>
        ) : (
          <div className={actionsClass}>
            <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          </div>
        )
      }
    >
      <div className="space-y-4 px-6 py-5">
        {!selectedUser ? (
          <>
            <SearchField aria-label="Search customers" value={search} onChange={setSearch} className="relative w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-fg-3" aria-hidden />
              <Input
                placeholder="Search customer by name, email or phone"
                autoFocus
                className="h-10 w-full rounded-[10px] border border-line bg-surface-2 pl-9 pr-9 text-sm text-fg outline-none placeholder:text-fg-3 data-focused:border-accent touch:h-12 touch:text-base [&::-webkit-search-cancel-button]:hidden"
              />
              {search ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-2 top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-md text-fg-3 hover:text-fg touch:size-9"
                >
                  <X className="size-4" aria-hidden />
                </button>
              ) : null}
            </SearchField>

            {debouncedSearch.length < 2 ? (
              <p className="py-4 text-center text-xs text-fg-3">Type at least 2 characters to search active customer accounts.</p>
            ) : searchResults.isPending ? (
              <SkeletonRows rows={3} />
            ) : items.length > 0 ? (
              <div className="max-h-64 divide-y divide-line overflow-y-auto rounded-xl border border-line bg-surface">
                {items.map((user) => (
                  <div key={user.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={user.name ?? user.email} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{user.name ?? user.email}</p>
                        <p className="truncate text-xs text-fg-3">
                          {user.email}
                          {user.phone ? ` · ${maskPhone(user.phone)}` : ''}
                        </p>
                      </div>
                    </div>
                    <Button size="sm" variant="ghost" icon={UserPlus} onPress={() => setSelectedUser(user)}>
                      Select
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="py-4 text-center text-xs text-fg-3">No active customer found matching “{debouncedSearch}”.</p>
            )}
          </>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3">
              <Avatar name={selectedUser.name ?? selectedUser.email} size="md" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">{selectedUser.name ?? selectedUser.email}</p>
                <p className="truncate text-xs text-fg-3">{selectedUser.email}</p>
                {selectedUser.phone ? <p className="text-xs text-fg-3">{maskPhone(selectedUser.phone)}</p> : null}
              </div>
            </div>

            <TextField
              label="Audit log reason"
              value={reason}
              onChange={setReason}
              placeholder="e.g. Front desk manager appointment"
              isRequired
              description="Required for internal audit logs."
            />
          </div>
        )}
      </div>
    </ResponsiveDialog>
  );
}

export function StaffManagement() {
  const me = useMe();
  const client = useQueryClient();
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [demotingUser, setDemotingUser] = useState<AdminUser | null>(null);

  const isSuperAdmin = isSuperAdminEmail(me.data?.email);

  const staffQuery = $api.useQuery(
    'get',
    '/v1/admin/users',
    { params: { query: { role: 'ADMIN', limit: 100 } } },
    { enabled: isSuperAdmin },
  );

  const demoteMutation = $api.useMutation('post', '/v1/admin/users/{id}/role');

  const refresh = () => {
    client.invalidateQueries({ predicate: (q) => String(q.queryKey[1]).startsWith('/v1/admin/users') });
  };

  const handleDemote = async (reason: string) => {
    if (!demotingUser) return;
    try {
      await demoteMutation.mutateAsync({
        params: { path: { id: demotingUser.id } },
        body: { role: 'USER', reason },
      });
      notifyDone(`Removed staff access for ${firstName(demotingUser.name)}`, 'They are now a regular customer.');
      setDemotingUser(null);
      refresh();
    } catch (e) {
      notifyError("Couldn't remove staff access", e as never);
    }
  };

  if (!isSuperAdmin) {
    return (
      <Notice tone="neutral" icon={Info} title="Superadmin access required">
        Only the workstation superadmin ({SUPERADMIN_EMAIL}) has permission to manage staff team members.
      </Notice>
    );
  }

  const staffList = staffQuery.data?.items ?? [];

  return (
    <section className="space-y-5">
      <SectionTitle
        title={
          <>
            <ShieldCheck className="size-4 text-accent-fg" aria-hidden /> Staff & Access Control
          </>
        }
        right={
          <Button variant="primary" size="sm" icon={UserPlus} onPress={() => setIsAddOpen(true)}>
            Add staff member
          </Button>
        }
      >
        Manage staff accounts with access to the Megatron staff workstation console. Superadmin is permanently tied to{' '}
        <span className="font-semibold text-fg">{SUPERADMIN_EMAIL}</span>.
      </SectionTitle>

      {staffQuery.isError ? (
        <Notice
          tone="danger"
          icon={TriangleAlert}
          title="Couldn't load staff list"
          action={<Button size="sm" onPress={() => staffQuery.refetch()}>Retry</Button>}
        >
          Check your connection and try again.
        </Notice>
      ) : staffQuery.isPending ? (
        <SkeletonRows rows={4} />
      ) : staffList.length ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface md:rounded-[14px]">
          <div aria-hidden className="hidden h-9 items-center gap-4 bg-surface-2 px-4 text-[11px] font-semibold uppercase tracking-[0.05em] text-fg-3 md:flex">
            <span className="w-72 shrink-0">Staff Member</span>
            <span className="w-32 shrink-0">Role</span>
            <span className="flex-1 text-right">Joined</span>
            <span className="w-36 shrink-0 text-right">Actions</span>
          </div>

          <div className="divide-y divide-line">
            {staffList.map((user) => {
              const isUserSuperAdmin = isSuperAdminEmail(user.email);
              const isCurrentUser = user.id === me.data?.id;

              return (
                <div key={user.id} className="flex min-h-[64px] flex-col gap-2 p-4 md:flex-row md:items-center md:gap-4">
                  <div className="flex min-w-0 flex-1 items-center gap-3 md:w-72 md:flex-initial md:shrink-0">
                    <Avatar name={user.name ?? user.email} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold">{user.name ?? user.email}</p>
                        {isCurrentUser ? (
                          <span className="rounded bg-surface-3 px-1.5 py-0.2 text-[10px] font-medium text-fg-2">
                            You
                          </span>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-fg-3">
                        {user.email}
                        {user.phone ? ` · ${maskPhone(user.phone)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="w-32 shrink-0 max-md:mt-1">
                    {isUserSuperAdmin ? (
                      <Chip tone="accent">
                        <Crown className="size-3 text-amber-500" aria-hidden />
                        Superadmin
                      </Chip>
                    ) : (
                      <Chip tone="neutral">Staff</Chip>
                    )}
                  </div>

                  <p className="hidden flex-1 text-right text-xs text-fg-2 md:block">
                    {day(user.createdAt)}
                  </p>

                  <div className="flex items-center justify-end md:w-36 md:shrink-0">
                    {isUserSuperAdmin ? (
                      <span className="text-xs font-medium text-fg-3">Permanent</span>
                    ) : isCurrentUser ? (
                      <span className="text-xs font-medium text-fg-3">Current session</span>
                    ) : (
                      <Button
                        variant="danger-soft"
                        size="sm"
                        icon={UserMinus}
                        onPress={() => setDemotingUser(user)}
                      >
                        Remove staff
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <EmptyState
          icon={Users}
          title="No staff members found"
          action={<Button icon={UserPlus} onPress={() => setIsAddOpen(true)}>Add staff member</Button>}
        >
          Add active customer accounts as staff members to give them access.
        </EmptyState>
      )}

      <AddStaffDialog
        isOpen={isAddOpen}
        onOpenChange={setIsAddOpen}
        onPromoted={refresh}
      />

      {demotingUser ? (
        <ReasonDialog
          isOpen={!!demotingUser}
          onOpenChange={(o) => !o && setDemotingUser(null)}
          title={`Remove staff access for ${firstName(demotingUser.name)}?`}
          description="They will no longer have access to the staff console and will return to being a regular customer."
          label="Reason"
          placeholder="e.g. Role reassignment or departure"
          confirmLabel="Remove staff access"
          icon={UserMinus}
          danger
          pending={demoteMutation.isPending}
          onConfirm={handleDemote}
        />
      ) : null}
    </section>
  );
}
