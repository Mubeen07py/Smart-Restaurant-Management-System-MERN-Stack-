import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { 
  fetchDashboardSummary, 
  fetchTableStatus, 
  fetchRevenueStats, 
  fetchReservations,
  fetchOrders,
  fetchLowStockItems,
  fetchMenu
} from '../utils/api';
import { formatCurrency, formatDateTime } from '../utils/helpers';
import { 
  FiUsers, 
  FiShoppingCart, 
  FiDollarSign, 
  FiPackage,
  FiActivity,
  FiCalendar,
  FiInfo,
  FiAlertCircle,
  FiClock,
  FiCheck,
  FiBookOpen,
  FiCoffee
} from 'react-icons/fi';
import { Line, Doughnut, Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';

// Register ChartJS components
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  ArcElement,
  Title,
  Tooltip,
  Legend
);

const Dashboard = () => {
  const [summary, setSummary] = useState(null);
  const [tables, setTables] = useState([]);
  const [revenue, setRevenue] = useState(null);
  const [loading, setLoading] = useState(true);
  const [recentReservations, setRecentReservations] = useState([]);
  const [recentOrders, setRecentOrders] = useState([]);
  const [lowStockItems, setLowStockItems] = useState([]);
  const [popularItems, setPopularItems] = useState([]);
  
  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        setLoading(true);
        
        // Fetch dashboard summary
        const summaryData = await fetchDashboardSummary();
        setSummary(summaryData);
        
        // Fetch table status
        const tablesData = await fetchTableStatus();
        setTables(tablesData);
        
        // Fetch revenue stats
        const revenueData = await fetchRevenueStats();
        setRevenue(revenueData);
        
        // Fetch recent reservations
        const reservationsData = await fetchReservations({ limit: 5 });
        setRecentReservations(reservationsData);
        
        // Fetch recent orders
        const ordersData = await fetchOrders({ limit: 5 });
        setRecentOrders(ordersData);
        
        // Fetch low stock items
        const lowStockData = await fetchLowStockItems();
        setLowStockItems(lowStockData);
        
        // Fetch menu items data for popular items
        const menuData = await fetchMenu();
        // Sort by popularity/sales count if available, otherwise just showing first few
        const popular = menuData.sort((a, b) => (b.salesCount || 0) - (a.salesCount || 0)).slice(0, 5);
        setPopularItems(popular);
        
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
        toast.error('Failed to load dashboard data');
      } finally {
        setLoading(false);
      }
    };
    
    fetchDashboardData();
  }, []);
  
  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading dashboard data...</p>
      </div>
    );
  }
  
  // Sales data for charts
  const revenueChartData = {
    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    datasets: [
      {
        label: 'Weekly Revenue',
        data: revenue?.weeklyRevenue || [12000, 19000, 15000, 22000, 31000, 41000, 35000],
        borderColor: 'rgb(53, 162, 235)',
        backgroundColor: 'rgba(53, 162, 235, 0.5)',
      },
    ],
  };
  
  // Table status chart data
  const tableStatusData = {
    labels: ['Available', 'Reserved', 'Occupied'],
    datasets: [
      {
        data: [
          tables.filter(t => t.status === 'Available').length,
          tables.filter(t => t.status === 'Reserved').length,
          tables.filter(t => t.status === 'Occupied').length
        ],
        backgroundColor: [
          'rgba(75, 192, 192, 0.7)',
          'rgba(255, 206, 86, 0.7)',
          'rgba(255, 99, 132, 0.7)',
        ],
        borderColor: [
          'rgba(75, 192, 192, 1)',
          'rgba(255, 206, 86, 1)',
          'rgba(255, 99, 132, 1)',
        ],
        borderWidth: 1,
      },
    ],
  };
  
  // Orders by category chart
  const ordersByCategoryData = {
    labels: ['Appetizers', 'Main Course', 'Desserts', 'Beverages', 'Specials'],
    datasets: [
      {
        label: 'Orders by Category',
        data: [25, 42, 18, 30, 15],
        backgroundColor: [
          'rgba(255, 99, 132, 0.7)',
          'rgba(54, 162, 235, 0.7)',
          'rgba(255, 206, 86, 0.7)',
          'rgba(75, 192, 192, 0.7)',
          'rgba(153, 102, 255, 0.7)',
        ],
      },
    ],
  };
  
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
      case 'Waitlisted':
        return 'bg-info';
      default:
        return 'bg-secondary';
    }
  };
  
  const getOrderStatusBadgeClass = (status) => {
    switch (status) {
      case 'Completed':
        return 'bg-success';
      case 'Preparing':
        return 'bg-warning';
      case 'Pending':
        return 'bg-info';
      case 'Cancelled':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  };
  
  return (
    <div className="dashboard">
      <h2 className="mb-4">Dashboard</h2>
      
      {/* Summary cards */}
      <div className="row mb-4">
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="text-muted">Today's Reservations</h6>
                  <h3 className="mt-2 mb-0">{summary?.reservations?.today || 0}</h3>
                </div>
                <div className="rounded-circle bg-primary bg-opacity-10 p-3">
                  <FiCalendar className="text-primary" size={24} />
                </div>
              </div>
              <div className="mt-3">
                <small className="text-muted">
                  {summary?.reservations?.pending || 0} pending confirmation
                </small>
              </div>
            </div>
          </div>
        </div>
        
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="text-muted">Today's Orders</h6>
                  <h3 className="mt-2 mb-0">{summary?.orders?.today || 0}</h3>
                </div>
                <div className="rounded-circle bg-success bg-opacity-10 p-3">
                  <FiShoppingCart className="text-success" size={24} />
                </div>
              </div>
              <div className="mt-3">
                <small className="text-muted">
                  Revenue: {formatCurrency(summary?.orders?.revenue || 0)}
                </small>
              </div>
            </div>
          </div>
        </div>
        
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="text-muted">Available Tables</h6>
                  <h3 className="mt-2 mb-0">{summary?.tables?.available || 0}</h3>
                </div>
                <div className="rounded-circle bg-info bg-opacity-10 p-3">
                  <FiUsers className="text-info" size={24} />
                </div>
              </div>
              <div className="mt-3">
                <small className="text-muted">
                  Out of {summary?.tables?.total || 10} total tables
                </small>
              </div>
            </div>
          </div>
        </div>
        
        <div className="col-md-3 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-body">
              <div className="d-flex justify-content-between align-items-start">
                <div>
                  <h6 className="text-muted">Low Stock Items</h6>
                  <h3 className="mt-2 mb-0">{lowStockItems?.length || 0}</h3>
                </div>
                <div className="rounded-circle bg-danger bg-opacity-10 p-3">
                  <FiAlertCircle className="text-danger" size={24} />
                </div>
              </div>
              <div className="mt-3">
                <small className="text-muted">
                  <Link to="/inventory" className="text-decoration-none">View inventory</Link>
                </small>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Charts Row */}
      <div className="row mb-4">
        {/* Table Status Chart */}
        <div className="col-lg-4 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Table Status</h5>
              <Link to="/tables" className="btn btn-sm btn-outline-primary">Manage Tables</Link>
            </div>
            <div className="card-body">
              <div className="text-center py-3">
                <Doughnut 
                  data={tableStatusData} 
                  options={{
                    responsive: true,
                    plugins: {
                      legend: {
                        position: 'bottom',
                      }
                    }
                  }}
                />
              </div>
              <div className="mt-3">
                <div className="d-flex justify-content-between border-bottom pb-2 mb-2">
                  <span>Available:</span>
                  <span className="badge bg-success">{tables.filter(t => t.status === 'Available').length}</span>
                </div>
                <div className="d-flex justify-content-between border-bottom pb-2 mb-2">
                  <span>Reserved:</span>
                  <span className="badge bg-warning">{tables.filter(t => t.status === 'Reserved').length}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span>Occupied:</span>
                  <span className="badge bg-danger">{tables.filter(t => t.status === 'Occupied').length}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        
        {/* Recent Orders */}
        <div className="col-lg-8 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Recent Orders</h5>
              <Link to="/orders" className="btn btn-sm btn-outline-primary">View All</Link>
            </div>
            <div className="card-body p-0">
              {recentOrders.length > 0 ? (
                <div className="table-responsive">
                  <table className="table mb-0">
                    <thead>
                      <tr>
                        <th className="ps-4">Order #</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map(order => (
                        <tr key={order._id}>
                          <td className="ps-4">{order.orderNumber}</td>
                          <td>{formatCurrency(order.totalAmount)}</td>
                          <td>
                            <span className={`badge ${getOrderStatusBadgeClass(order.status)}`}>
                              {order.status}
                            </span>
                          </td>
                          <td>{new Date(order.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center py-4">No recent orders.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Second Row - Low Stock Items */}
      <div className="row mb-4">
        {/* Low Stock Items */}
        <div className="col-lg-12 mb-3">
          <div className="card border-0 shadow-sm h-100">
            <div className="card-header bg-white border-0 d-flex justify-content-between align-items-center">
              <h5 className="mb-0">Low Stock Alerts</h5>
              <Link to="/inventory" className="btn btn-sm btn-outline-primary">View Inventory</Link>
            </div>
            <div className="card-body px-0">
              {lowStockItems.length > 0 ? (
                <div className="table-responsive">
                  <table className="table">
                    <thead>
                      <tr>
                        <th className="ps-4">Item</th>
                        <th>Current Stock</th>
                        <th>Threshold</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockItems.map(item => (
                        <tr key={item._id}>
                          <td className="ps-4">{item.itemName}</td>
                          <td>{item.quantity} {item.unit || ''}</td>
                          <td>{item.lowStockThreshold} {item.unit || ''}</td>
                          <td>
                            {item.quantity <= 0 ? (
                              <span className="badge bg-danger">Out of Stock</span>
                            ) : (
                              <span className="badge bg-warning">Low Stock</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-center py-4">No low stock items.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard; 