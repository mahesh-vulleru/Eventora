import { EVENT_IMAGES } from '@/config/eventImages';

export const DEMO_CUSTOMER_PROFILE = {
  id: 'demo-customer-001',
  name: 'Aarav Sharma (Demo)',
  email: 'demo.customer@eventora.app',
  phone: '+91 98765 00000',
  isVerified: true,
};

export const DEMO_EVENTS = [
  {
    _id: 'demo-evt-music-1',
    title: 'Neon Echoes Live Concert',
    slug: 'demo-neon-echoes-live',
    category: 'Music',
    bannerUrl: EVENT_IMAGES.music,
    startDate: '2027-02-14T19:00:00.000Z',
    venue: { name: 'JLN Stadium', city: 'New Delhi', isOnline: false },
    startingPrice: 1499,
  },
  {
    _id: 'demo-evt-tech-2',
    title: 'Eventora AI & Cloud Summit',
    slug: 'demo-ai-cloud-summit',
    category: 'Tech',
    bannerUrl: EVENT_IMAGES.tech,
    startDate: '2027-03-10T09:30:00.000Z',
    venue: { name: 'HICC', city: 'Hyderabad', isOnline: false },
    startingPrice: 2499,
  },
  {
    _id: 'demo-evt-workshop-3',
    title: 'Editorial UI/UX Design Workshop',
    slug: 'demo-editorial-ui-workshop',
    category: 'Workshop',
    bannerUrl: EVENT_IMAGES.workshop,
    startDate: '2027-03-22T14:00:00.000Z',
    venue: { name: 'Online', city: '', isOnline: true },
    startingPrice: 799,
  },
];

export const DEMO_BOOKINGS = [
  {
    _id: 'demo-bkg-1',
    bookingReference: 'DEMO-EVT-1001',
    status: 'confirmed',
    refundStatus: 'none' as const,
    totalAmount: 2998,
    currency: 'INR',
    createdAt: '2026-12-01T10:00:00.000Z',
  },
  {
    _id: 'demo-bkg-2',
    bookingReference: 'DEMO-EVT-1002',
    status: 'pending',
    refundStatus: 'none' as const,
    totalAmount: 2499,
    currency: 'INR',
    createdAt: '2026-12-05T11:30:00.000Z',
  },
  {
    _id: 'demo-bkg-3',
    bookingReference: 'DEMO-EVT-1003',
    status: 'cancelled',
    refundStatus: 'completed' as const,
    totalAmount: 799,
    currency: 'INR',
    createdAt: '2026-11-20T09:15:00.000Z',
  },
];

export const DEMO_TICKETS = [
  {
    _id: 'demo-tck-1',
    ticketCode: 'DEMO-TCK-001',
    qrPayload: 'DEMO-QR-INVALID-FOR-REAL-ENTRY',
    status: 'valid' as const,
  },
  {
    _id: 'demo-tck-2',
    ticketCode: 'DEMO-TCK-002',
    qrPayload: 'DEMO-QR-INVALID-FOR-REAL-ENTRY',
    status: 'checked_in' as const,
  },
];
