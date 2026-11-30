import React from 'react';
import { adminService } from '../../services/adminService';
import BookingList from './BookingList';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'upcoming', label: 'Searching' },
  { key: 'ongoing', label: 'On trip' },
];

const fetchPage = (params) => adminService.getRideRequests(params);

// A ride still searching or on its way is cancelled first; the ride record is
// kept for earnings and reports, it just leaves this list.
const isLive = (b) => ['UPCOMING', 'ACCEPTED', 'ONGOING', 'SEARCHING'].includes(b.status);

const Trips = () => (
  <BookingList
    title="Trips"
    subtitle="Every ride request: who booked, where to, which captain and how it was paid."
    tabs={TABS}
    fetchPage={fetchPage}
    typeFilter
    onDelete={(b) => adminService.deleteTripRequest(b.id)}
    deleteQuestion={(b) => (isLive(b)
      ? `Trip ${b.requestId} is still active. Cancel it and delete it from the list?`
      : `Delete trip ${b.requestId} from the list?`)}
    emptyText="No trips found."
  />
);

export default Trips;
