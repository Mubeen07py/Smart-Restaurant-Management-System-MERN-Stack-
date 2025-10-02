import React, { useContext } from 'react';
import { FiBell, FiUser } from 'react-icons/fi';
import { AuthContext } from '../context/AuthContext';

const Header = () => {
  const { user } = useContext(AuthContext);

  return (
    <header className="bg-white  py-3 px-6 d-flex justify-content-between align-items-left" style={{ marginLeft: '250px', zIndex: 100 }}>
      <div>
        <h5 className="m-0">Welcome, {user?.email || 'Admin'}</h5>
        <small className="text-muted">
          {new Date().toLocaleDateString('en-LK', { 
            weekday: 'long', 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}
        </small>
      </div>
     
      
    </header>
  );
};

export default Header; 