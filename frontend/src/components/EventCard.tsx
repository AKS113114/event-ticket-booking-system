import { Calendar, MapPin, Tag, Users } from 'lucide-react';
import React from 'react';
import { EventItem } from '../types';
import { formatCurrency, formatDateTime } from '../utils/format';

interface EventCardProps {
  event: EventItem;
  isAdmin: boolean;
  onBook: (event: EventItem) => void;
  onEdit: (event: EventItem) => void;
  onAddSeats: (event: EventItem) => void;
  onDelete: (event: EventItem) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  isAdmin,
  onBook,
  onEdit,
  onAddSeats,
  onDelete,
}) => {
  const isPast = new Date(event.dateTime) <= new Date();
  const isSoldOut = event.seatsAvailable === 0;
  const isBookDisabled = isPast || isSoldOut;

  const bookLabel = isPast ? 'Event Started' : isSoldOut ? 'Sold Out' : 'Book';

  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-shadow hover:shadow-md">
      <div>
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-medium text-slate-700">
            <Tag className="h-3 w-3" />
            {event.eventCode}
          </span>
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
        </div>

        <h3 className="mt-4 text-lg font-bold text-slate-900">{event.name}</h3>

        <dl className="mt-4 space-y-2 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{event.venue}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>{formatDateTime(event.dateTime)}</dd>
          </div>
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 shrink-0 text-slate-400" />
            <dd>
              <span
                className={
                  event.seatsAvailable === 0
                    ? 'font-semibold text-rose-600'
                    : 'font-semibold text-emerald-700'
                }
              >
                {event.seatsAvailable}
              </span>{' '}
              seats available
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-400">Ticket Price</p>
            <p className="text-xl font-bold text-slate-900">{formatCurrency(event.ticketPrice)}</p>
          </div>

          <button
            type="button"
            disabled={isBookDisabled}
            onClick={() => onBook(event)}
            className={`rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
              isBookDisabled
                ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                : 'bg-indigo-600 text-white hover:bg-indigo-700'
            }`}
          >
            {bookLabel}
          </button>
        </div>

        {isAdmin && (
          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => onEdit(event)}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onAddSeats(event)}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
            >
              + Add Seats
            </button>
            <button
              type="button"
              onClick={() => onDelete(event)}
              className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100"
            >
              Delete
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
