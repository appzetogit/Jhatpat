import React from 'react';
import { adminService } from '../../services/adminService';
import BookingList from './BookingList';

const TABS = [
  { key: 'all', label: 'All' },
  { key: 'completed', label: 'Delivered' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'upcoming', label: 'Searching' },
  { key: 'ongoing', label: 'On the way' },
];

const fetchPage = (params) => adminService.getDeliveries(params);

const Deliveries = () => (
  <BookingList
    title="Parcel deliveries"
    subtitle="Parcel bookings with sender, receiver, category and delivery status."
    tabs={TABS}
    fetchPage={fetchPage}
    searchPlaceholder="Search by ID, sender, receiver, category or address"
    emptyText="No parcel deliveries found."
  />
);

export default Deliveries;
