export type UserRole = 'customer' | 'organizer' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
}

export interface FavoriteEvent {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bannerUrl: string | null;
  startDate: string;
  venue: {
    name: string;
    city: string;
    country: string;
    isOnline: boolean;
  };
  savedAt: string;
}

export interface CustomerFavorites {
  favorites: FavoriteEvent[];
  count: number;
}

export interface FavoriteStatus {
  isFavorite: boolean;
}

export interface RecentlyViewedEvent {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bannerUrl: string | null;
  startDate: string;
  venue: {
    name: string;
    city: string;
    country: string;
    isOnline: boolean;
  } | null;
  viewedAt: string;
}

export interface RecentlyViewedEvents {
  events: RecentlyViewedEvent[];
  count: number;
}

export interface RecommendedEvent {
  id: string;
  title: string;
  slug: string;
  summary: string;
  bannerUrl: string | null;
  startDate: string;
  venue: {
    name: string;
    city: string;
    country: string;
    isOnline: boolean;
  } | null;
  recommendationReason: string;
}

export interface RecommendedEvents {
  events: RecommendedEvent[];
  count: number;
}

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled' | 'refunded';

export interface RecentBookingActivity {
  bookingId: string;
  bookingReference: string;
  status: BookingStatus;
  totalAmount: number;
  currency: string;
  ticketCount: number;
  activityAt: string;
  event: {
    id: string;
    title: string;
    slug: string;
    startDate: string;
  } | null;
}

export interface RecentBookingActivities {
  activities: RecentBookingActivity[];
  count: number;
}

