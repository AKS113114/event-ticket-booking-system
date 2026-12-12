import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { EventsDashboard } from '../src/pages/EventsDashboard';
import { EventItem, Role } from '../src/types';

vi.mock('../src/api/client', async () => {
  const actual = await vi.importActual<typeof import('../src/api/client')>('../src/api/client');
  return {
    ...actual,
    apiClient: {
      get: vi.fn(),
      post: vi.fn(),
      put: vi.fn(),
      delete: vi.fn(),
    },
  };
});

const mockedGet = vi.mocked(apiClient.get);
const mockedPost = vi.mocked(apiClient.post);

function setAuthUser(role: Role) {
  localStorage.setItem(TOKEN_STORAGE_KEY, 'test-jwt-token');
  localStorage.setItem(
    USER_STORAGE_KEY,
    JSON.stringify({
      id: role === 'ADMIN' ? 1 : 2,
      email: role === 'ADMIN' ? 'admin@example.com' : 'user@example.com',
      name: role === 'ADMIN' ? 'System Admin' : 'Demo User',
      role,
      createdAt: '2026-12-01T00:00:00.000Z',
    }),
  );
}

const sampleEvents: EventItem[] = [
  {
    id: 1,
    eventCode: 'CONF-2027',
    name: 'TypeScript Summit',
    venue: 'Moscone Center',
    category: 'Technology',
    dateTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 100,
    seatsAvailable: 25,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 2,
    eventCode: 'SOLD-2027',
    name: 'Sold Out Comedy',
    venue: 'Laugh Factory',
    category: 'Comedy',
    dateTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 50,
    seatsAvailable: 0,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
  {
    id: 3,
    eventCode: 'PAST-2026',
    name: 'Past Tech Meetup',
    venue: 'Old Hall',
    category: 'Technology',
    dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
    ticketPrice: 20,
    seatsAvailable: 15,
    createdAt: '2026-12-01T00:00:00.000Z',
  },
];

function renderDashboard() {
  return render(
    <MemoryRouter>
      <AuthProvider>
        <EventsDashboard />
      </AuthProvider>
    </MemoryRouter>,
  );
}

describe('EventsDashboard', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    mockedGet.mockResolvedValue({ data: { events: sampleEvents } });
  });

  it('disables Book button with "Sold Out" when seatsAvailable === 0 and "Event Started" when event is in the past', async () => {
    setAuthUser('USER');
    renderDashboard();

    await screen.findByText('TypeScript Summit');

    const bookButtons = screen.getAllByRole('button', { name: 'Book' });
    expect(bookButtons).toHaveLength(1);
    expect(bookButtons[0]).toBeEnabled();

    const soldOutButton = screen.getByRole('button', { name: 'Sold Out' });
    expect(soldOutButton).toBeDisabled();

    const eventStartedButton = screen.getByRole('button', { name: 'Event Started' });
    expect(eventStartedButton).toBeDisabled();
  });

  it('hides Admin controls for standard USER role', async () => {
    setAuthUser('USER');
    renderDashboard();

    await screen.findByText('TypeScript Summit');

    expect(screen.queryByRole('button', { name: /\+ Create Event/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Edit$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /\+ Add Seats/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Delete$/i })).not.toBeInTheDocument();
  });

  it('shows Admin controls (+ Create Event, Edit, + Add Seats, Delete) for ADMIN role', async () => {
    setAuthUser('ADMIN');
    renderDashboard();

    await screen.findByText('TypeScript Summit');

    expect(screen.getByRole('button', { name: /\+ Create Event/i })).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Edit$/i })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /\+ Add Seats/i })).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: /^Delete$/i })).toHaveLength(3);
  });

  it('submits search filter form with query parameters to /events/search and resets filters', async () => {
    setAuthUser('USER');
    const user = userEvent.setup();
    renderDashboard();

    await screen.findByText('TypeScript Summit');

    await user.type(screen.getByPlaceholderText(/search by event name/i), 'TypeScript');
    await user.type(screen.getByPlaceholderText(/venue/i), 'Moscone');
    await user.selectOptions(screen.getByLabelText(/category/i), 'Technology');
    await user.type(screen.getByLabelText(/min price/i), '50');
    await user.type(screen.getByLabelText(/max price/i), '150');
    await user.type(screen.getByLabelText(/start date/i), '2027-01-01');
    await user.type(screen.getByLabelText(/end date/i), '2027-12-31');

    mockedGet.mockResolvedValueOnce({ data: { events: [sampleEvents[0]] } });
    await user.click(screen.getByRole('button', { name: /search/i }));

    await waitFor(() => {
      expect(mockedGet).toHaveBeenCalledWith('/events/search', {
        params: {
          name: 'TypeScript',
          venue: 'Moscone',
          category: 'Technology',
          minPrice: '50',
          maxPrice: '150',
          startDate: '2027-01-01',
          endDate: '2027-12-31',
        },
      });
    });

    mockedGet.mockResolvedValueOnce({ data: { events: sampleEvents } });
    await user.click(screen.getByRole('button', { name: /reset filters/i }));

    await waitFor(() => {
      expect(mockedGet).toHaveBeenLastCalledWith('/events');
    });
  });

  it('opens booking modal, updates live total price, and submits booking', async () => {
    setAuthUser('USER');
    const user = userEvent.setup();
    mockedPost.mockResolvedValueOnce({
      data: {
        booking: {
          id: 99,
          userId: 2,
          eventId: 1,
          tickets: 3,
          totalPrice: 300,
          status: 'CONFIRMED',
        },
      },
    });

    renderDashboard();
    await screen.findByText('TypeScript Summit');

    await user.click(screen.getByRole('button', { name: 'Book' }));

    const qtyInput = screen.getByLabelText(/number of tickets/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '3');

    expect(screen.getByText(/\$300\.00/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /confirm booking/i }));

    await waitFor(() => {
      expect(mockedPost).toHaveBeenCalledWith('/events/1/book', { tickets: 3 });
    });
  });
});
