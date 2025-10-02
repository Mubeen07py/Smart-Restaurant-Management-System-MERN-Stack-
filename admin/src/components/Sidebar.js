import React, { useContext } from 'react';
import { NavLink } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { 
  FiHome, 
  FiPackage, 
  FiBook, 
  FiCalendar, 
  FiShoppingCart, 
  FiClipboard,
  FiSettings,
  FiLogOut,
  FiUsers,
  FiDollarSign,
  FiBarChart2
} from 'react-icons/fi';

const Sidebar = () => {
  const { logout } = useContext(AuthContext);

  const handleLogout = () => {
    logout();
  };

  return (
    <div className="sidebar bg-dark text-white d-flex flex-column" style={{ minHeight: '100vh', width: '250px', position: 'fixed', top: 0, left: 0 }}>
      <div className="p-3 border-bottom border-secondary">
        <h4 className="text-center">RASAPIYASA</h4>
        <h6 className="text-center text-muted">Admin Panel</h6>
      </div>
      
      <div className="p-3">
        <ul className="nav flex-column">
          <li className="nav-item mb-3">
            <NavLink to="/dashboard" className={({ isActive }) => 
              `nav-link ${isActive ? 'active fw-bold text-warning' : 'text-white'}`
            }>
              <FiHome className="me-2" /> Dashboard
            </NavLink>
          </li>
          
          {/* Reservation Management Section */}
          <li className="nav-item mb-3">
            <div className="nav-link text-white fw-bold">
              <FiCalendar className="me-2" /> Reservations
            </div>
            <ul className="nav flex-column ms-4 mt-1">
              <li className="nav-item">
                <NavLink to="/tables" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Tables
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/reservations" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Reservations
                </NavLink>
              </li>
            </ul>
          </li>
          
          {/* Inventory & Kitchen Section */}
          <li className="nav-item mb-3">
            <div className="nav-link text-white fw-bold">
              <FiPackage className="me-2" /> Inventory & Kitchen
            </div>
            <ul className="nav flex-column ms-4 mt-1">
              <li className="nav-item">
                <NavLink to="/inventory" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Inventory
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/kitchen" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Kitchen Usage
                </NavLink>
              </li>
            </ul>
          </li>
          
          {/* Order System Section */}
          <li className="nav-item mb-3">
            <div className="nav-link text-white fw-bold">
              <FiShoppingCart className="me-2" /> Order System
            </div>
            <ul className="nav flex-column ms-4 mt-1">
              <li className="nav-item">
                <NavLink to="/menu" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Menu Items
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/orders" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Orders
                </NavLink>
              </li>
            </ul>
          </li>
          
          {/* Finance Section */}
          <li className="nav-item mb-3">
            <div className="nav-link text-white fw-bold">
              <FiDollarSign className="me-2" /> Finance
            </div>
            <ul className="nav flex-column ms-4 mt-1">
              <li className="nav-item">
                <NavLink to="/accounts" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Accounts
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/transactions" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Transactions
                </NavLink>
              </li>
              <li className="nav-item">
                <NavLink to="/reports" className={({ isActive }) => 
                  `nav-link py-1 ${isActive ? 'active text-warning' : 'text-white'}`
                }>
                  Reports
                </NavLink>
              </li>
            </ul>
          </li>
        </ul>
      </div>
      
      <div className="mt-auto p-3">
        <button 
          className="btn btn-outline-danger w-100" 
          onClick={handleLogout}
        >
          <FiLogOut className="me-2" /> Logout
        </button>
      </div>
    </div>
  );
};

export default Sidebar; 