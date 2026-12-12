import { Plus, RotateCcw, Search } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';
import { apiClient, getApiErrorMessage } from '../api/client';
import { AddSeatsModal } from '../components/AddSeatsModal';
import { BookingModal } from '../components/BookingModal';
import { EventCard } from '../components/EventCard';
import { EventFormModal, EventFormValues } from '../components/EventFormModal';
import { useAuth } from '../context/AuthContext';
import { EventItem, EventSearchFilters } from '../types';

const CATEGORY_OPTIONS = [
  'Technology',
  'Music',
  'Comedy',
  'Design',
  'Sports',
  'Art',
  'Business',
];

const EMPTY_FILTERS: EventSearchFilters = {
  name: '',
  venue: '',
  category: '',
  minPrice: '',
  maxPrice: '',
  startDate: '',
  endDate: '',
};

export const EventsDashboard: React.FC = () => {
  const { isAdmin } = useAuth();

  const [events, setEvents] = useState<EventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [filters, setFilters] = useState<EventSearchFilters>(EMPTY_FILTERS);

  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [addSeatsEvent, setAddSeatsEvent] = useState<EventItem | null>(null);

  const loadUpcomingEvents = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<{ events: EventItem[] }>('/events');
      setEvents(response.data.events);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUpcomingEvents();
  }, [loadUpcomingEvents]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const params: Record<string, string> = {};
    (Object.keys(filters) as Array<keyof EventSearchFilters>).forEach((key) => {
      const val = filters[key]?.trim();
      if (val) {
        params[key] = val;
      }
    });

    if (Object.keys(params).length === 0) {
      await loadUpcomingEvents();
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.get<{ events: EventItem[] }>('/events/search', { params });
      setEvents(response.data.events);
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to search events'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetFilters = async () => {
    setFilters(EMPTY_FILTERS);
    await loadUpcomingEvents();
  };

  const handleBookConfirm = async (eventId: number, tickets: number) => {
    try {
      await apiClient.post(`/events/${eventId}/book`, { tickets });
      setBookingEvent(null);
      setNotice(`Successfully booked ${tickets} ticket(s)!`);
      await loadUpcomingEvents();
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Unable to complete booking'));
    }
  };

  const handleCreateOrUpdateEvent = async (values: EventFormValues) => {
    try {
      if (editingEvent) {
        await apiClient.put(`/events/${editingEvent.id}`, values);
        setEditingEvent(null);
        setNotice(`Updated "${values.name}".`);
      } else {
        await apiClient.post('/events', values);
        setIsCreateOpen(false);
        setNotice(`Created "${values.name}".`);
      }
      await loadUpcomingEvents();
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Failed to save event'));
    }
  };

  const handleAddSeats = async (eventId: number, seats: number) => {
    try {
      await apiClient.post(`/events/${eventId}/add-seats`, { seats });
      setAddSeatsEvent(null);
      setNotice(`Added ${seats} seat(s).`);
      await loadUpcomingEvents();
    } catch (err) {
      throw new Error(getApiErrorMessage(err, 'Failed to add seats'));
    }
  };

  const handleDeleteEvent = async (event: EventItem) => {
    setError(null);
    try {
      await apiClient.delete(`/events/${event.id}`);
      setNotice(`Deleted "${event.name}".`);
      await loadUpcomingEvents();
    } catch (err) {
      setError(getApiErrorMessage(err, 'Failed to delete event'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Upcoming Events</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse live events, filter by category or price, and book seats instantly.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            <span>+ Create Event</span>
          </button>
        )}
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-name" className="block text-xs font-semibold text-slate-600">
              Event Name
            </label>
            <input
              id="filter-name"
              type="text"
              placeholder="Search by event name..."
              value={filters.name ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, name: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-venue" className="block text-xs font-semibold text-slate-600">
              Venue
            </label>
            <input
              id="filter-venue"
              type="text"
              placeholder="Search by venue..."
              value={filters.venue ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, venue: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-category" className="block text-xs font-semibold text-slate-600">
              Category
            </label>
            <select
              id="filter-category"
              value={filters.category ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, category: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">All Categories</option>
              {CATEGORY_OPTIONS.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label
                htmlFor="filter-min-price"
                className="block text-xs font-semibold text-slate-600"
              >
                Min Price
              </label>
              <input
                id="filter-min-price"
                type="number"
                min={0}
                placeholder="0"
                value={filters.minPrice ?? ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, minPrice: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="filter-max-price"
                className="block text-xs font-semibold text-slate-600"
              >
                Max Price
              </label>
              <input
                id="filter-max-price"
                type="number"
                min={0}
                placeholder="500"
                value={filters.maxPrice ?? ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, maxPrice: e.target.value }))}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="filter-start-date"
              className="block text-xs font-semibold text-slate-600"
            >
              Start Date
            </label>
            <input
              id="filter-start-date"
              type="date"
              value={filters.startDate ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="filter-end-date" className="block text-xs font-semibold text-slate-600">
              End Date
            </label>
            <input
              id="filter-end-date"
              type="date"
              value={filters.endDate ?? ''}
              onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-end gap-2 sm:col-span-2">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Search className="h-4 w-4" />
              <span>Search</span>
            </button>
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset Filters</span>
            </button>
          </div>
        </div>
      </form>

      {notice && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading events...</div>
      ) : events.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white py-12 text-center">
          <p className="text-base font-medium text-slate-700">No events match your criteria.</p>
          <p className="mt-1 text-sm text-slate-500">Try adjusting or resetting your filters.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              isAdmin={isAdmin}
              onBook={(ev) => setBookingEvent(ev)}
              onEdit={(ev) => setEditingEvent(ev)}
              onAddSeats={(ev) => setAddSeatsEvent(ev)}
              onDelete={(ev) => void handleDeleteEvent(ev)}
            />
          ))}
        </div>
      )}

      {bookingEvent && (
        <BookingModal
          event={bookingEvent}
          onClose={() => setBookingEvent(null)}
          onConfirm={handleBookConfirm}
        />
      )}

      {(isCreateOpen || editingEvent) && (
        <EventFormModal
          initialEvent={editingEvent}
          onClose={() => {
            setIsCreateOpen(false);
            setEditingEvent(null);
          }}
          onSubmit={handleCreateOrUpdateEvent}
        />
      )}

      {addSeatsEvent && (
        <AddSeatsModal
          event={addSeatsEvent}
          onClose={() => setAddSeatsEvent(null)}
          onSubmit={handleAddSeats}
        />
      )}
    </div>
  );
};
