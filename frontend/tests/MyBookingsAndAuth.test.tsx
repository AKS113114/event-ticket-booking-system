import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiClient, TOKEN_STORAGE_KEY, USER_STORAGE_KEY } from '../src/api/client';
import { AuthProvider } from '../src/context/AuthContext';
import { LoginPage } from '../src/pages/LoginPage';
import { MyBookingsPage } from '../src/pages/MyBookingsPage';
import { BookingItem } from '../src/types';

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

const mockedApi = vi.mocked(apiClient);

describe('LoginPage & MyBookingsPage', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });

  it('autofills admin and user demo credentials on LoginPage', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: /demo admin/i }));
    expect(screen.getByLabelText(/email/i)).toHaveValue('admin@example.com');
    expect(screen.getByLabelText(/password/i)).toHaveValue('Admin@123');

    await user.click(screen.getByRole('button', { name: /demo user/i }));
    expect(screen.getByLabelText(/email/i)).toHaveValue('user@example.com');
    expect(screen.getByLabelText(/password/i)).toHaveValue('User@123');
  });

  it('renders Cancel Booking only for CONFIRMED upcoming bookings', async () => {
    localStorage.setItem(TOKEN_STORAGE_KEY, 'test-token');
    localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify({
        id: 2,
        email: 'user@example.com',
        name: 'Demo User',
        role: 'USER',
        createdAt: '2026-12-01T00:00:00.000Z',
      }),
    );

    const bookings: BookingItem[] = [
      {
        id: 1,
        userId: 2,
        eventId: 10,
        tickets: 2,
        totalPrice: 200,
        status: 'CONFIRMED',
        bookedAt: '2026-12-10T10:00:00.000Z',
        event: {
          id: 10,
          eventCode: 'UP-CONF',
          name: 'Upcoming Confirmed Show',
          venue: 'Arena 1',
          category: 'Music',
          dateTime: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString(),
          ticketPrice: 100,
          seatsAvailable: 10,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      },
      {
        id: 2,
        userId: 2,
        eventId: 11,
        tickets: 1,
        totalPrice: 50,
        status: 'CANCELLED',
        bookedAt: '2026-12-10T10:00:00.000Z',
        event: {
          id: 11,
          eventCode: 'UP-CANC',
          name: 'Already Cancelled Show',
          venue: 'Arena 2',
          category: 'Comedy',
          dateTime: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000).toISOString(),
          ticketPrice: 50,
          seatsAvailable: 10,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      },
      {
        id: 3,
        userId: 2,
        eventId: 12,
        tickets: 1,
        totalPrice: 75,
        status: 'CONFIRMED',
        bookedAt: '2026-12-01T10:00:00.000Z',
        event: {
          id: 12,
          eventCode: 'PAST-CONF',
          name: 'Past Started Show',
          venue: 'Arena 3',
          category: 'Tech',
          dateTime: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
          ticketPrice: 75,
          seatsAvailable: 10,
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      },
    ];

    mockedApi.get.mockResolvedValueOnce({ data: { bookings } });

    render(
      <MemoryRouter>
        <AuthProvider>
          <MyBookingsPage />
        </AuthProvider>
      </MemoryRouter>,
    );

    await screen.findByText('Upcoming Confirmed Show');
    expect(screen.getByText('Already Cancelled Show')).toBeInTheDocument();
    expect(screen.getByText('Past Started Show')).toBeInTheDocument();

    const cancelButtons = screen.getAllByRole('button', { name: /cancel booking/i });
    expect(cancelButtons).toHaveLength(1);
  });
});
