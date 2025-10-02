import React from 'react';
import Sidebar from './Sidebar';
import Header from './Header';

const AdminLayout = ({ children }) => {
  return (
    <div className="d-flex">
      <Sidebar />
      <div style={{ flex: 1, marginLeft: '250px' }}>
        <Header />
        <main className="container-fluid p-4">
          {children}
        </main>
      </div>
    </div>
  );
};

export default AdminLayout; 