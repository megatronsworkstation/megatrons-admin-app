'use client';

import { X } from 'lucide-react';
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
  type ModalOverlayProps,
} from 'react-aria-components';
import { useShell } from '@/lib/device';
import { cn } from '@/lib/utils';
import { IconButton } from './button';

interface OverlayProps extends Omit<ModalOverlayProps, 'children' | 'className'> {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  /** Width of the centered dialog on desktop. */
  width?: number;
  /** The content brings its own header and close button; the title stays for screen readers. */
  bare?: boolean;
  className?: string;
}

function Header({ title, description, close }: { title: string; description?: React.ReactNode; close: () => void }) {
  return (
    <div className="flex items-start gap-3 border-b border-line py-4 pl-6 pr-3">
      <div className="min-w-0 flex-1">
        <Heading slot="title" className="font-display text-xl font-semibold">
          {title}
        </Heading>
        {description ? <p className="mt-0.5 text-[13px] text-fg-3">{description}</p> : null}
      </div>
      <IconButton icon={X} label="Close" onPress={close} />
    </div>
  );
}

/**
 * Centered dialog on desktop; a bottom sheet on tablet and a full-height sheet on phone.
 * Sheets close with the X button or by tapping outside. There is no swipe to dismiss.
 */
export function ResponsiveDialog({ title, description, children, footer, width = 600, bare, className, ...props }: OverlayProps) {
  const shell = useShell();
  const sheet = shell !== 'desktop';
  return (
    <ModalOverlay
      isDismissable
      {...props}
      className={cn(
        'fixed inset-0 z-50 flex bg-overlay data-entering:animate-fade-in data-exiting:animate-fade-out',
        sheet ? 'items-end' : 'items-start justify-center overflow-y-auto p-6 pt-[8vh]',
      )}
    >
      <Modal
        style={sheet ? undefined : { width }}
        className={cn(
          'flex flex-col overflow-hidden border-line-strong bg-surface shadow-2xl outline-none',
          sheet
            ? cn(
                'w-full rounded-t-3xl border-t data-entering:animate-sheet-up data-exiting:animate-sheet-down',
                shell === 'phone' ? 'h-[calc(100dvh-env(safe-area-inset-top)-12px)]' : 'max-h-[88dvh]',
              )
            : // Tall dialogs keep their footer on screen too; only the body scrolls.
              'max-h-[calc(100dvh-8vh-24px)] max-w-full rounded-[20px] border data-entering:animate-pop-in data-exiting:animate-pop-out',
          className,
        )}
      >
        <AriaDialog className="flex min-h-0 flex-1 flex-col outline-none">
          {({ close }) => (
            <>
              {bare ? (
                <Heading slot="title" className="sr-only">
                  {title}
                </Heading>
              ) : (
                <Header title={title} description={description} close={close} />
              )}
              {/* A flex column, so content with its own scroll area and action bar (payment review,
                  customer panel) gets a fixed height and keeps its buttons in view. */}
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain">{children}</div>
              {footer ? (
                <div className="border-t border-line px-6 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))]">{footer}</div>
              ) : null}
            </>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
