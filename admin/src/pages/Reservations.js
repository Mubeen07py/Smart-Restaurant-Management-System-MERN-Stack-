import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiSearch, FiFilter, FiCalendar, FiClock, FiCheck, FiX, FiInfo, FiMapPin } from 'react-icons/fi';
import { 
  fetchReservations, 
  updateReservationStatus, 
  cancelReservation,
  fetchTables
} from '../utils/api';

const Reservations = () => {
  const [reservations, setReservations] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedLocation, setSelectedLocation] = useState('');
  const [activeReservation, setActiveReservation] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Available table locations for filtering
  const locationOptions = [
    { value: '', label: 'All Locations' },
    { value: 'Window', label: 'Window' },
    { value: 'Center', label: 'Center' },
    { value: 'Bar', label: 'Bar' },
    { value: 'Outdoor', label: 'Outdoor' },
    { value: 'Private', label: 'Private' }
  ];

  useEffect(() => {
    fetchData();
    fetchTablesData();
  }, [selectedDate]);

  const fetchTablesData = async () => {
    try {
      const tablesData = await fetchTables();
      setTables(tablesData);
    } catch (error) {
      console.error('Error fetching tables:', error);
      toast.error('Failed to load tables data');
      setTables([]);
    }
  };

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Format the date for API query if selected
      const params = {};
      if (selectedDate) {
        params.date = selectedDate;
      }
      
      // Fetch reservations with optional date filter
      const reservationsData = await fetchReservations(params);
      
      // fetchReservations now returns an array directly, no need for additional checks
      setReservations(reservationsData);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load reservations data');
      setReservations([]);
    } finally {
      setLoading(false);
    }
  };
  
  // Update reservation status
  const handleStatusUpdate = async (reservationId, newStatus) => {
    try {
      setUpdatingStatus(true);
      await updateReservationStatus(reservationId, newStatus);
      toast.success(`Reservation ${newStatus.toLowerCase()}`);
      fetchData(); // Refresh data
      fetchTablesData(); // Refresh tables data to update availability
      setShowDetailsModal(false);
    } catch (error) {
      console.error('Error updating reservation status:', error);
      toast.error('Failed to update reservation status');
    } finally {
      setUpdatingStatus(false);
    }
  };
  
  // Cancel a reservation
  const handleCancel = async (reservationId) => {
    if (window.confirm('Are you sure you want to cancel this reservation?')) {
      try {
        setUpdatingStatus(true);
        await cancelReservation(reservationId);
        toast.success('Reservation cancelled');
        fetchData(); // Refresh data
        fetchTablesData(); // Refresh tables data to update availability
        setShowDetailsModal(false);
      } catch (error) {
        console.error('Error cancelling reservation:', error);
        toast.error('Failed to cancel reservation');
      } finally {
        setUpdatingStatus(false);
      }
    }
  };
  
  // Show reservation details
  const handleViewDetails = (reservation) => {
    setActiveReservation(reservation);
    setShowDetailsModal(true);
  };
  
  // Filter reservations by search, date, status, and location
  const filteredReservations = Array.isArray(reservations) ? reservations.filter(reservation => {
    if (!reservation) return false;
    
    // Search query filter
    const searchMatches = 
      reservation.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reservation.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reservation.reservationCode?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      reservation.contactNumber?.includes(searchQuery);
      
    // Status filter
    const statusMatches = selectedStatus ? reservation.status === selectedStatus : true;
    
    // Location filter
    const locationMatches = selectedLocation 
      ? (reservation.table && tables.find(t => t._id === reservation.table._id)?.location === selectedLocation)
      : true;
    
    return searchMatches && statusMatches && locationMatches;
  }) : [];
  
  // Sort reservations - first by date, then by time
  if (Array.isArray(filteredReservations) && filteredReservations.length > 0) {
    filteredReservations.sort((a, b) => {
      // First sort by date
      const dateA = new Date(a.date);
      const dateB = new Date(b.date);
      
      if (dateA < dateB) return -1;
      if (dateA > dateB) return 1;
      
      // If same date, sort by time slot
      const timeA = a.timeSlot?.split(' - ')[0] || '';
      const timeB = b.timeSlot?.split(' - ')[0] || '';
      
      return timeA.localeCompare(timeB);
    });
  }

  // Get the status badge class
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Confirmed':
        return 'bg-success';
      case 'Pending':
        return 'bg-warning';
      case 'Cancelled':
        return 'bg-danger';
      case 'Completed':
        return 'bg-secondary';
      default:
        return 'bg-secondary';
    }
  };
  
  // Render reservation details modal
  const renderDetailsModal = () => {
    if (!activeReservation) return null;
    
    return (
      <div className="modal-overlay" style={{ 
        position: 'fixed', 
        top: 0, 
        left: 0, 
        right: 0, 
        bottom: 0, 
        backgroundColor: 'rgba(0, 0, 0, 0.5)', 
        zIndex: 1050,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}>
        <div className="modal-dialog modal-lg" style={{ 
          margin: 0, 
          zIndex: 1051, 
          width: '90%', 
          maxWidth: '800px',
          boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)',
          borderRadius: '8px',
          overflow: 'hidden'
        }}>
          <div className="modal-content">
            <div className="modal-header" style={{
              background: '#f8f9fa',
              borderBottom: '1px solid #e9ecef',
              padding: '16px 24px'
            }}>
              <h5 className="modal-title d-flex align-items-center">
                <span className="me-2">Reservation Details</span>
                <span className={`badge ms-2 ${getStatusBadgeClass(activeReservation.status)}`} style={{ fontSize: '0.85rem' }}>
                  {activeReservation.status}
                </span>
              </h5>
              <button 
                type="button" 
                className="btn-close" 
                onClick={() => setShowDetailsModal(false)}
              ></button>
            </div>
            <div className="modal-body" style={{ padding: '24px', background: '#ffffff' }}>
              <div className="row">
                <div className="col-md-6">
                  <h6 className="fw-bold mb-3">Reservation Information</h6>
                  <div className="card border-0 bg-light">
                    <div className="card-body p-3">
                      <table className="table table-borderless mb-0">
                        <tbody>
                          <tr>
                            <td className="ps-0"><strong>Code:</strong></td>
                            <td><strong>{activeReservation.reservationCode || 'N/A'}</strong></td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Name:</strong></td>
                            <td>{activeReservation.name || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Email:</strong></td>
                            <td>{activeReservation.email || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Phone:</strong></td>
                            <td>{activeReservation.contactNumber || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>People:</strong></td>
                            <td>{activeReservation.numberOfPeople || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Date:</strong></td>
                            <td>{activeReservation.date ? new Date(activeReservation.date).toLocaleDateString() : 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Time:</strong></td>
                            <td>{activeReservation.timeSlot || 'N/A'}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <h6 className="fw-bold mb-3">Table Assignment</h6>
                  <div className="card border-0 bg-light">
                    <div className="card-body p-3">
                      {activeReservation.table ? (
                        <div>
                          <p className="mb-2">
                            <strong>Table {activeReservation.table.tableNumber}</strong> (Capacity: {activeReservation.table.capacity})
                          </p>
                          
                          {activeReservation.isSharedTable && (
                            <div className="alert alert-info mt-2 mb-0">
                              <i className="bi bi-people-fill me-2"></i>
                              Shared table with other guests
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-muted mb-0">No table assigned</p>
                      )}
                    </div>
                  </div>
                  
                  <h6 className="fw-bold mt-4 mb-3">Special Requests</h6>
                  <div className="card border-0 bg-light">
                    <div className="card-body p-3">
                      <p className="mb-0">{activeReservation.specialRequests || 'None'}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <div className="modal-footer" style={{ 
              borderTop: '1px solid #e9ecef',
              padding: '16px 24px',
              background: '#f8f9fa'
            }}>
              <div className="d-flex justify-content-between w-100">
                <div>
                  <button 
                    className="btn btn-danger"
                    onClick={() => handleCancel(activeReservation._id)}
                    disabled={['Cancelled', 'Completed'].includes(activeReservation.status) || updatingStatus}
                  >
                    {updatingStatus ? 'Processing...' : 'Cancel Reservation'}
                  </button>
                </div>
                <div>
                  <button 
                    className="btn btn-outline-secondary me-2" 
                    onClick={() => setShowDetailsModal(false)}
                  >
                    Close
                  </button>
                  
                  {activeReservation.status === 'Pending' && (
                    <button 
                      className="btn btn-success"
                      onClick={() => handleStatusUpdate(activeReservation._id, 'Confirmed')}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Processing...' : 'Confirm Reservation'}
                    </button>
                  )}
                  
                  {activeReservation.status === 'Confirmed' && (
                    <button 
                      className="btn btn-primary"
                      onClick={() => handleStatusUpdate(activeReservation._id, 'Completed')}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Processing...' : 'Mark as Completed'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (loading && !Array.isArray(reservations)) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading reservations...</p>
      </div>
    );
  }

  return (
    <div className="reservations">
      <h2 className="mb-4">Reservation Management</h2>
      
      {/* Filters */}
      <div className="card mb-4 border-0 shadow-sm">
        <div className="card-body">
          <div className="row">
            <div className="col-md-3 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiSearch />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by name, email, or code..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-3 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiCalendar />
                </span>
                <input
                  type="date"
                  className="form-control"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-2 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiFilter />
                </span>
                <select
                  className="form-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="Pending">Pending</option>
                  <option value="Confirmed">Confirmed</option>
                  <option value="Cancelled">Cancelled</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>
            </div>
            <div className="col-md-2 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiMapPin />
                </span>
                <select
                  className="form-select"
                  value={selectedLocation}
                  onChange={(e) => setSelectedLocation(e.target.value)}
                >
                  {locationOptions.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          
          <div className="d-flex justify-content-between mt-3">
            <div>
              <span className="text-muted">
                {filteredReservations.length} {filteredReservations.length === 1 ? 'reservation' : 'reservations'} found
              </span>
            </div>
            <div>
              <button 
                className="btn btn-outline-primary btn-sm"
                onClick={fetchData}
              >
                <i className="bi bi-arrow-clockwise me-1"></i>
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Reservations Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          {loading ? (
            <div className="text-center py-4">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="mt-2">Loading...</p>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Date & Time</th>
                    <th>Party Size</th>
                    <th>Table</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.isArray(filteredReservations) && filteredReservations.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="text-center py-4">
                        No reservations found with the current filters.
                      </td>
                    </tr>
                  ) : (
                    Array.isArray(filteredReservations) && filteredReservations.map(reservation => {
                      if (!reservation) return null;
                      
                      return (
                        <tr key={reservation._id}>
                          <td>
                            <div className="d-flex flex-column">
                              <span className="fw-medium">{reservation.name || 'N/A'}</span>
                              <small className="text-muted">
                                {reservation.email || 'N/A'}
                              </small>
                              <small className="text-muted">
                                {reservation.contactNumber || 'N/A'}
                              </small>
                            </div>
                          </td>
                          <td>
                            <div className="d-flex flex-column">
                              <span>{reservation.date ? new Date(reservation.date).toLocaleDateString() : 'N/A'}</span>
                              <small className="text-muted">
                                <FiClock className="me-1" size={12} />
                                {reservation.timeSlot || 'N/A'}
                              </small>
                              {reservation.reservationCode && (
                                <small className="text-primary">
                                  Code: {reservation.reservationCode}
                                </small>
                              )}
                            </div>
                          </td>
                          <td>
                            {reservation.numberOfPeople || 0} {reservation.numberOfPeople === 1 ? 'person' : 'people'}
                          </td>
                          <td>
                            {reservation.table ? (
                              <div className="d-flex flex-column">
                                <span>Table {reservation.table.tableNumber || 'N/A'}</span>
                                <small className={
                                  reservation.status === 'Confirmed' 
                                    ? 'text-danger' 
                                    : reservation.status === 'Cancelled' || reservation.status === 'Completed'
                                      ? 'text-success'
                                      : 'text-warning'
                                }>
                                  {reservation.status === 'Confirmed' 
                                    ? 'Reserved' 
                                    : reservation.status === 'Cancelled' || reservation.status === 'Completed'
                                      ? 'Available'
                                      : 'Pending'}
                                </small>
                                <small className="text-muted">
                                  {Array.isArray(tables) && 
                                   tables.find(t => t && t._id === reservation.table._id)?.location || ''}
                                </small>
                              </div>
                            ) : (
                              <span className="badge bg-secondary">Not Assigned</span>
                            )}
                          </td>
                          <td>
                            <span className={`badge ${getStatusBadgeClass(reservation.status)}`}>
                              {reservation.status || 'Unknown'}
                            </span>
                          </td>
                          <td>
                            <div className="btn-group">
                              {reservation.status === 'Pending' && (
                                <button
                                  className="btn btn-sm btn-success"
                                  onClick={() => handleStatusUpdate(reservation._id, 'Confirmed')}
                                  disabled={updatingStatus}
                                >
                                  <FiCheck size={16} />
                                  <span className="d-none d-md-inline ms-1">Confirm</span>
                                </button>
                              )}
                              
                              {reservation.status === 'Confirmed' && (
                                <button
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleStatusUpdate(reservation._id, 'Completed')}
                                  disabled={updatingStatus}
                                >
                                  <FiCheck size={16} />
                                  <span className="d-none d-md-inline ms-1">Complete</span>
                                </button>
                              )}
                              
                              {['Pending', 'Confirmed'].includes(reservation.status) && (
                                <button
                                  className="btn btn-sm btn-danger"
                                  onClick={() => handleCancel(reservation._id)}
                                  disabled={updatingStatus}
                                >
                                  <FiX size={16} />
                                  <span className="d-none d-md-inline ms-1">Cancel</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      
      {/* Reservation Details Modal */}
      {showDetailsModal && renderDetailsModal()}
    </div>
  );
};

export default Reservations; 