import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { FiSearch, FiFilter, FiCalendar, FiEye, FiCheck, FiX } from 'react-icons/fi';
import { formatCurrency } from '../utils/helpers';
import { fetchOrders, updateOrderStatus } from '../utils/api';

const Orders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [activeOrder, setActiveOrder] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Fetch orders on component mount and when filters change
  useEffect(() => {
    const fetchOrdersData = async () => {
      try {
        setLoading(true);
        
        // Prepare filter params
        const params = {};
        if (selectedStatus) params.status = selectedStatus;
        if (searchQuery) params.search = searchQuery;
        
        // Date filtering will be handled client-side for now
        const response = await fetchOrders(params);
        setOrders(response.orders || []);
      } catch (error) {
        console.error('Error fetching orders:', error);
        toast.error('Failed to load orders data');
        setOrders([]);
      } finally {
        setLoading(false);
      }
    };
    
    fetchOrdersData();
  }, [selectedStatus, searchQuery]);

  // Order status options
  const orderStatuses = ['All', 'Pending', 'Preparing', 'Ready', 'Completed', 'Cancelled'];

  // Filter orders by date if selected (client-side filter)
  const filteredOrders = orders.filter(order => {
    if (!selectedDate) return true;
    
    const orderDate = new Date(order.createdAt);
    const filterDate = new Date(selectedDate);
    
    return orderDate.toDateString() === filterDate.toDateString();
  });

  // Handle viewing order details
  const handleViewDetails = (order) => {
    setActiveOrder(order);
    setShowModal(true);
  };

  // Handle order status update
  const handleUpdateStatus = async (orderId, newStatus) => {
    try {
      setUpdatingStatus(true);
      await updateOrderStatus(orderId, newStatus);
      
      // Update the order in the local state
      setOrders(prevOrders => 
        prevOrders.map(order => 
          order._id === orderId ? { ...order, status: newStatus } : order
        )
      );
      
      toast.success(`Order status updated to ${newStatus}`);
      setShowModal(false); // Close the modal after update
    } catch (error) {
      console.error('Error updating order status:', error);
      toast.error('Failed to update order status');
    } finally {
      setUpdatingStatus(false);
    }
  };

  // Get badge class for order status
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Pending': return 'bg-warning';
      case 'Preparing': return 'bg-info';
      case 'Ready': return 'bg-success';
      case 'Completed': return 'bg-secondary';
      case 'Cancelled': return 'bg-danger';
      default: return 'bg-secondary';
    }
  };

  // Render order details modal
  const renderOrderModal = () => {
    if (!activeOrder) return null;
    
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
                <span className="me-2">Order Details - {activeOrder.orderNumber}</span>
                <span className={`badge ms-2 ${getStatusBadgeClass(activeOrder.status)}`} style={{ fontSize: '0.85rem' }}>
                  {activeOrder.status}
                </span>
              </h5>
              <button 
                type="button" 
                className="btn-close" 
                onClick={() => setShowModal(false)}
              ></button>
            </div>
            <div className="modal-body" style={{ padding: '24px', background: '#ffffff' }}>
              <div className="row">
                <div className="col-md-6">
                  <h6 className="fw-bold mb-3">Customer Information</h6>
                  <div className="card border-0 bg-light">
                    <div className="card-body p-3">
                      <table className="table table-borderless mb-0">
                        <tbody>
                          <tr>
                            <td className="ps-0"><strong>Name:</strong></td>
                            <td>{activeOrder.customer?.name || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Phone:</strong></td>
                            <td>{activeOrder.customer?.phone || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Email:</strong></td>
                            <td>{activeOrder.customer?.email || 'N/A'}</td>
                          </tr>
                          <tr>
                            <td className="ps-0"><strong>Order Type:</strong></td>
                            <td>{activeOrder.orderType || 'N/A'}</td>
                          </tr>
                          {activeOrder.orderType === 'dine-in' && (
                            <tr>
                              <td className="ps-0"><strong>Table:</strong></td>
                              <td>{activeOrder.tableNumber || 'N/A'}</td>
                            </tr>
                          )}
                          {activeOrder.orderType === 'delivery' && (
                            <tr>
                              <td className="ps-0"><strong>Delivery Address:</strong></td>
                              <td>{activeOrder.deliveryAddress || 'N/A'}</td>
                            </tr>
                          )}
                          <tr>
                            <td className="ps-0"><strong>Payment Method:</strong></td>
                            <td className="text-capitalize">{activeOrder.paymentMethod || 'N/A'}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
                <div className="col-md-6">
                  <h6 className="fw-bold mb-3">Order Items</h6>
                  <div className="card border-0 bg-light">
                    <div className="card-body p-3">
                      <div className="table-responsive">
                        <table className="table table-sm">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th>Qty</th>
                              <th>Price</th>
                              <th>Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeOrder.items?.map((item, index) => (
                              <tr key={index}>
                                <td>{item.name}</td>
                                <td>{item.quantity}</td>
                                <td>{formatCurrency(item.price)}</td>
                                <td>{formatCurrency(item.price * item.quantity)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr>
                              <th colSpan="3" className="text-end">Total:</th>
                              <th>{formatCurrency(activeOrder.totalAmount)}</th>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  </div>
                  
                  {activeOrder.notes && (
                    <div className="mt-3">
                      <h6 className="fw-bold mb-2">Notes:</h6>
                      <div className="card border-0 bg-light">
                        <div className="card-body p-3">
                          <p className="mb-0">{activeOrder.notes}</p>
                        </div>
                      </div>
                    </div>
                  )}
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
                  {activeOrder.status !== 'Cancelled' && activeOrder.status !== 'Completed' && (
                    <button
                      className="btn btn-danger"
                      onClick={() => handleUpdateStatus(activeOrder._id, 'Cancelled')}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Processing...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
                <div>
                  <button
                    className="btn btn-outline-secondary me-2"
                    onClick={() => setShowModal(false)}
                  >
                    Close
                  </button>
                  
                  {activeOrder.status === 'Pending' && (
                    <button
                      className="btn btn-info"
                      onClick={() => handleUpdateStatus(activeOrder._id, 'Preparing')}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Processing...' : 'Mark as Preparing'}
                    </button>
                  )}
                  
                  {activeOrder.status === 'Preparing' && (
                    <button
                      className="btn btn-success"
                      onClick={() => handleUpdateStatus(activeOrder._id, 'Ready')}
                      disabled={updatingStatus}
                    >
                      {updatingStatus ? 'Processing...' : 'Mark as Ready'}
                    </button>
                  )}
                  
                  {activeOrder.status === 'Ready' && (
                    <button
                      className="btn btn-primary"
                      onClick={() => handleUpdateStatus(activeOrder._id, 'Completed')}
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

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading orders...</p>
      </div>
    );
  }

  return (
    <div className="orders">
      <h2 className="mb-4">Order Management</h2>
      
      {/* Filters */}
      <div className="card mb-4 border-0 shadow-sm">
        <div className="card-body">
          <div className="row">
            <div className="col-md-4 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiSearch />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search by order ID or customer..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-4 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiFilter />
                </span>
                <select
                  className="form-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  {orderStatuses.map(status => (
                    <option key={status} value={status === 'All' ? '' : status}>
                      {status}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="col-md-4">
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
          </div>
          
          <div className="d-flex justify-content-between mt-3">
            <div>
              <span className="text-muted">
                {filteredOrders.length} {filteredOrders.length === 1 ? 'order' : 'orders'} found
              </span>
            </div>
            <div>
              <button 
                className="btn btn-outline-primary btn-sm"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedStatus('');
                  setSelectedDate('');
                }}
              >
                <i className="bi bi-arrow-clockwise me-1"></i>
                Reset Filters
              </button>
            </div>
          </div>
        </div>
      </div>
      
      {/* Orders Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-hover align-middle">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Date & Time</th>
                  <th>Customer</th>
                  <th>Type/Table</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      No orders found with the current filters.
                    </td>
                  </tr>
                ) : (
                  filteredOrders.map(order => (
                    <tr key={order._id}>
                      <td>
                        <span className="fw-medium">{order.orderNumber}</span>
                      </td>
                      <td>
                        {new Date(order.createdAt).toLocaleDateString()}<br />
                        <small className="text-muted">
                          {new Date(order.createdAt).toLocaleTimeString()}
                        </small>
                      </td>
                      <td>
                        <div>
                          <span>{order.customer?.name || 'N/A'}</span><br />
                          <small className="text-muted">{order.customer?.phone || 'N/A'}</small>
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark">
                          {order.orderType === 'dine-in' ? `Dine-in (Table ${order.tableNumber || 'N/A'})` : 
                           order.orderType === 'delivery' ? 'Delivery' : 'Takeaway'}
                        </span>
                      </td>
                      <td>
                        <span className="fw-medium">{formatCurrency(order.totalAmount)}</span>
                      </td>
                      <td>
                        <span className={`badge ${getStatusBadgeClass(order.status)}`}>
                          {order.status}
                        </span>
                      </td>
                      <td>
                        <div className="btn-group">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => handleViewDetails(order)}
                          >
                            <FiEye size={16} />
                            <span className="d-none d-md-inline ms-1">Details</span>
                          </button>
                          
                          {order.status === 'Pending' && (
                            <button
                              className="btn btn-sm btn-info"
                              onClick={() => handleUpdateStatus(order._id, 'Preparing')}
                              disabled={updatingStatus}
                            >
                              <FiCheck size={16} />
                              <span className="d-none d-md-inline ms-1">Prepare</span>
                            </button>
                          )}
                          
                          {order.status === 'Preparing' && (
                            <button
                              className="btn btn-sm btn-success"
                              onClick={() => handleUpdateStatus(order._id, 'Ready')}
                              disabled={updatingStatus}
                            >
                              <FiCheck size={16} />
                              <span className="d-none d-md-inline ms-1">Ready</span>
                            </button>
                          )}
                          
                          {order.status === 'Ready' && (
                            <button
                              className="btn btn-sm btn-primary"
                              onClick={() => handleUpdateStatus(order._id, 'Completed')}
                              disabled={updatingStatus}
                            >
                              <FiCheck size={16} />
                              <span className="d-none d-md-inline ms-1">Complete</span>
                            </button>
                          )}
                          
                          {['Pending', 'Preparing', 'Ready'].includes(order.status) && (
                            <button
                              className="btn btn-sm btn-danger"
                              onClick={() => handleUpdateStatus(order._id, 'Cancelled')}
                              disabled={updatingStatus}
                            >
                              <FiX size={16} />
                              <span className="d-none d-md-inline ms-1">Cancel</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
      
      {/* Order Details Modal */}
      {showModal && renderOrderModal()}
    </div>
  );
};

export default Orders; 