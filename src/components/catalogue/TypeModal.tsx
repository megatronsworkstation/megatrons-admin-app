import React, { useState, useEffect, useRef } from 'react';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, DialogBody } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { fetchApi } from '@/lib/api';
import type { PlanType } from '@/app/(dashboard)/catalogue/page';
import { X } from 'lucide-react';

export type TypeModalState = { type: PlanType };

export function TypeModal({
  modalState,
  onClose,
  onUpdated,
}: {
  modalState: TypeModalState | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [inputValue, setInputValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (modalState) {
      const p = modalState.type.perks;
      setTags(p ? p.split(',').map(s => s.trim()).filter(Boolean) : []);
      setInputValue('');
    }
  }, [modalState]);

  if (!modalState) return null;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const newTag = inputValue.trim();
      if (newTag && !tags.includes(newTag)) {
        setTags([...tags, newTag]);
      }
      setInputValue('');
    } else if (e.key === 'Backspace' && !inputValue && tags.length > 0) {
      setTags(tags.slice(0, -1));
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setLoading(true);
      await fetchApi(`/admin/types/${modalState.type.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ perks: tags.join(', ') }),
      });
      onUpdated();
      onClose();
    } catch (err: any) {
      console.error(err);
      alert(err?.message || 'Failed to update type');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={!!modalState} onClose={onClose} className="w-full max-w-md">
      <DialogHeader>
        <DialogTitle>Edit Perks for {modalState.type.name}</DialogTitle>
      </DialogHeader>
      <form onSubmit={handleSubmit}>
        <DialogBody className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-zinc-400">Perks</label>
            <div 
              className="mt-1 flex flex-wrap gap-2 items-center bg-zinc-800 border border-zinc-700 rounded-md p-2 focus-within:border-zinc-500 transition-colors cursor-text"
              onClick={() => inputRef.current?.focus()}
            >
              {tags.map((tag, idx) => (
                <span 
                  key={idx} 
                  className="flex items-center gap-1 bg-zinc-700 text-zinc-200 text-sm px-2.5 py-1 rounded-full"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="text-zinc-400 hover:text-zinc-700 transition-colors"
                  >
                    <X size={14} />
                  </button>
                </span>
              ))}
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={tags.length === 0 ? "Type a perk and press Enter..." : ""}
                className="flex-1 bg-transparent border-none text-zinc-200 text-sm focus:outline-none focus:ring-0 min-w-[120px] placeholder:text-zinc-500 py-1"
              />
            </div>
            <p className="text-xs text-zinc-500 mt-2">
              Type a perk and press <strong>Enter</strong> to add it.
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={loading}>
            {loading ? 'Saving...' : 'Save Perks'}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  );
}
