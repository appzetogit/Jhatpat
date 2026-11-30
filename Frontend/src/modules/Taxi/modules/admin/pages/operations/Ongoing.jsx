import React from 'react';
import { adminService } from '../../services/adminService';
import BookingList from './BookingList';

const TABS = [
  { key: 'all', label: 'All live' },
  { key: 'upcoming', label: 'Searching' },
  { key: 'accepted', label: 'Driver assigned' },
  { key: 'ongoing', label: 'On trip' },
];

const fetchPage = (params) => adminService.getOngoingRides(params);

const Ongoing = () => (
  <BookingList
    title="Live bookings"
    subtitle="Rides and parcels happening right now. This list refreshes by itself."
    tabs={TABS}
    fetchPage={fetchPage}
    typeFilter
    refreshMs={15000}
    onDelete={(b) => adminService.deleteOngoingRide(b.id)}
    deleteQuestion={(b) => `Delete ${b.requestId}? This removes it for both the customer and the driver.`}
    emptyText="Nothing is on the road right now."
  />
);

export default Ongoing;
