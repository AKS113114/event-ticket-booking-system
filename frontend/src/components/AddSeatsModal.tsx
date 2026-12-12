import { X } from 'lucide-react';
import React, { useState } from 'react';
import { EventItem } from '../types';

interface AddSeatsModalProps {
  event: EventItem;
  onClose: () => void;
  onSubmit: (eventId: number, seats: number) => Promise<void>;
}

export const AddSeatsModal: React.FC<AddSeatsModalProps> = ({ event, onClose, onSubmit }) => {
  const [seats, setSeats] = useState<number>(10);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!Number.isInteger(seats) || seats < 1) {
      setError('Please enter a whole integer >= 1.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(event.id, seats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add seats');
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-seats-title"
        className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="flex items-center justify-between">
          <h2 id="add-seats-title" className="text-lg font-bold text-slate-900">
            Add Seats
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-1 text-sm text-slate-500">
          {event.name} (Currently {event.seatsAvailable} seats)
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="seats-to-add" className="block text-sm font-medium text-slate-700">
              Seats to Add
            </label>
            <input
              id="seats-to-add"
              type="number"
              min={1}
              step={1}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
          )}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Adding...' : 'Add Seats'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
