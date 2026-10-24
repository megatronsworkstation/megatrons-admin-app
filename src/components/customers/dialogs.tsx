'use client';

import { useQueryClient } from '@tanstack/react-query';
import { UserPlus, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { TextField } from '@/components/ui/field';
import { Notice } from '@/components/ui/misc';
import { ResponsiveDialog } from '@/components/ui/overlay';
import { notifyDone, notifyError } from '@/lib/actions';
import { $api, type Schemas } from '@/lib/api/client';
import { firstName, normalisePhone } from '@/lib/format';
import { Info } from 'lucide-react';

type Customer = Schemas['AdminUser'];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function useRefreshUsers() {
  const client = useQueryClient();
  return () => client.invalidateQueries({ predicate: (q) => String(q.queryKey[1]).startsWith('/v1/admin/users') });
}

/** A destructive or audited account action that the API requires a reason for. */
export function ReasonDialog({
  isOpen,
  onOpenChange,
  title,
  description,
  label,
  placeholder,
  confirmLabel,
  icon,
  danger,
  pending,
  onConfirm,
}: {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  label: string;
  placeholder: string;
  confirmLabel: string;
  icon: LucideIcon;
  danger?: boolean;
  pending?: boolean;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState('');
  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      width={520}
      footer={
        <div className="flex justify-end gap-2 max-sm:[&>*]:flex-1">
          <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant={danger ? 'danger-solid' : 'primary'}
            icon={icon}
            isDisabled={reason.trim().length < 3}
            isPending={pending}
            onPress={async () => {
              await onConfirm(reason.trim());
              setReason('');
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="px-6 py-5">
        <TextField label={label} value={reason} onChange={setReason} placeholder={placeholder} autoFocus isRequired description="Kept in the audit log." />
      </div>
    </ResponsiveDialog>
  );
}

/** Create a customer account. The API needs a name and an email; phone is stored in E.164. */
export function AddCustomerDialog({ isOpen, onOpenChange, onCreated }: { isOpen: boolean; onOpenChange: (open: boolean) => void; onCreated?: (customer: Customer) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const refresh = useRefreshUsers();
  const create = $api.useMutation('post', '/v1/admin/users', { onSettled: refresh });

  const e164 = phone.trim() ? normalisePhone(phone) : null;
  const phoneInvalid = !!phone.trim() && !e164;
  const ready = name.trim().length >= 1 && EMAIL.test(email.trim()) && !phoneInvalid;

  const reset = () => {
    setName('');
    setEmail('');
    setPhone('');
  };

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) reset();
        onOpenChange(open);
      }}
      title="Add customer"
      description="They get an email invitation to sign in to the Megatron app."
      width={560}
      footer={
        <div className="flex justify-end gap-2 max-sm:[&>*]:flex-1">
          <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            icon={UserPlus}
            isDisabled={!ready}
            isPending={create.isPending}
            onPress={async () => {
              try {
                const created = await create.mutateAsync({
                  body: { name: name.trim(), email: email.trim(), ...(e164 ? { phone: e164 } : {}), sendInvitation: true },
                });
                notifyDone(`${firstName(created.name)} is added`, 'An invitation email is on its way.');
                reset();
                onOpenChange(false);
                onCreated?.(created);
              } catch (e) {
                notifyError("Couldn't add the customer", e as never);
              }
            }}
          >
            Add customer
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 py-5">
        <TextField label="Full name" value={name} onChange={setName} autoComplete="off" autoFocus isRequired />
        <TextField label="Email" type="email" inputMode="email" value={email} onChange={setEmail} autoComplete="off" isRequired description="Their sign-in and where receipts go." />
        <TextField
          label="Phone (optional)"
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={setPhone}
          placeholder="0803 555 4521"
          isInvalid={phoneInvalid}
          errorMessage="That doesn't look like a Nigerian phone number."
        />
      </div>
    </ResponsiveDialog>
  );
}

/** Edit name, phone and email. Changing the email starts a verified address change. */
export function EditCustomerDialog({ customer, isOpen, onOpenChange }: { customer: Customer; isOpen: boolean; onOpenChange: (open: boolean) => void }) {
  const [name, setName] = useState(customer.name ?? '');
  const [email, setEmail] = useState(customer.email);
  const [phone, setPhone] = useState(customer.phone ?? '');
  const refresh = useRefreshUsers();
  const update = $api.useMutation('patch', '/v1/admin/users/{id}', { onSettled: refresh });

  const e164 = phone.trim() ? normalisePhone(phone) : null;
  const phoneInvalid = !!phone.trim() && !e164;
  const emailChanged = email.trim().toLowerCase() !== customer.email.toLowerCase();
  const ready = name.trim().length >= 1 && EMAIL.test(email.trim()) && !phoneInvalid;

  return (
    <ResponsiveDialog
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      title={`Edit ${firstName(customer.name)}'s details`}
      width={560}
      footer={
        <div className="flex justify-end gap-2 max-sm:[&>*]:flex-1">
          <Button onPress={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            isDisabled={!ready}
            isPending={update.isPending}
            onPress={async () => {
              const body: { name?: string; email?: string; phone?: string | null } = {};
              if (name.trim() !== (customer.name ?? '')) body.name = name.trim();
              if (emailChanged) body.email = email.trim();
              const nextPhone = e164 ?? null;
              if (nextPhone !== (customer.phone ?? null)) body.phone = nextPhone;
              if (!Object.keys(body).length) {
                onOpenChange(false);
                return;
              }
              try {
                await update.mutateAsync({ params: { path: { id: customer.id } }, body });
                notifyDone('Details saved', emailChanged ? 'The new email takes effect once they confirm it.' : undefined);
                onOpenChange(false);
              } catch (e) {
                notifyError("Couldn't save the details", e as never);
              }
            }}
          >
            Save details
          </Button>
        </div>
      }
    >
      <div className="space-y-4 px-6 py-5">
        <TextField label="Full name" value={name} onChange={setName} autoComplete="off" isRequired />
        <TextField label="Phone" type="tel" inputMode="tel" value={phone} onChange={setPhone} isInvalid={phoneInvalid} errorMessage="That doesn't look like a Nigerian phone number." />
        <TextField label="Email" type="email" inputMode="email" value={email} onChange={setEmail} isRequired />
        {emailChanged ? (
          <Notice tone="info" icon={Info} title="Email changes need confirming">
            The new address only takes over once it&apos;s confirmed. Until then they keep signing in with the old one.
          </Notice>
        ) : null}
        {customer.pendingEmailChange ? (
          <Notice tone="warning" icon={Info} title="An email change is already waiting">
            Waiting for {customer.pendingEmailChange} to be confirmed.
          </Notice>
        ) : null}
      </div>
    </ResponsiveDialog>
  );
}
