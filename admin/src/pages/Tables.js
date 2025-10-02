import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { fetchTables, updateTable } from '../utils/api';
import { FiSearch, FiEdit2 } from 'react-icons/fi';

const Tables = () => {
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [formData, setFormData] = useState({
    capacity: 4,
    location: '',
    notes: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Available table locations
  const locationOptions = [
    { value: '', label: 'Select Location' },
    { value: 'Window', label: 'Window' },
    { value: 'Center', label: 'Center' },
    { value: 'Bar', label: 'Bar' },
    { value: 'Outdoor', label: 'Outdoor' },
    { value: 'Private', label: 'Private' }
  ];

  useEffect(() => {
    fetchTableData();
  }, []);

  const fetchTableData = async () => {
    try {
      setLoading(true);
      const data = await fetchTables();
      setTables(data);
    } catch (error) {
      console.error('Error fetching tables:', error);
      toast.error('Failed to load tables data');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : 
              name === 'capacity' ? parseInt(value) : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!editingTable) {
      toast.info('You can only edit existing tables, not create new ones');
      return;
    }
    
    try {
      setIsSubmitting(true);
      
      const updateData = {
        capacity: formData.capacity,
        location: formData.location,
        notes: formData.notes
      };
      
      await updateTable(editingTable._id, updateData);
      toast.success('Table updated successfully');
      
      // Refresh tables
      fetchTableData();
      resetForm();
    } catch (error) {
      console.error('Error updating table:', error);
      toast.error(error.message || 'Failed to update table');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (table) => {
    setEditingTable(table);
    setFormData({
      capacity: table.capacity,
      location: table.location || '',
      notes: table.notes || ''
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setEditingTable(null);
    setFormData({
      capacity: 4,
      location: '',
      notes: ''
    });
    setShowForm(false);
  };

  // Filter tables by search query
  const filteredTables = tables.filter(table => {
    return table.tableNumber.toString().includes(searchQuery) ||
           table.location.toLowerCase().includes(searchQuery.toLowerCase());
  });

  // Sort by table number
  filteredTables.sort((a, b) => a.tableNumber - b.tableNumber);

  if (loading && tables.length === 0) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading tables...</p>
      </div>
    );
  }

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Available':
        return 'bg-success';
      case 'Reserved':
        return 'bg-warning';
      case 'Occupied':
        return 'bg-danger';
      default:
        return 'bg-secondary';
    }
  };

  return (
    <div className="tables">
      <h2 className="mb-4">Table Management</h2>
      
      {/* Search */}
      <div className="card mb-4 border-0 shadow-sm">
        <div className="card-body">
          <div className="row">
            <div className="col-md-6">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiSearch />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search tables..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Edit Form */}
      {showForm && (
        <div className="card mb-4 border-0 shadow-sm">
          <div className="card-header bg-white">
            <h5 className="mb-0">Edit Table {editingTable?.tableNumber}</h5>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="capacity" className="form-label">Capacity</label>
                  <input
                    type="number"
                    className="form-control"
                    id="capacity"
                    name="capacity"
                    value={formData.capacity}
                    onChange={handleInputChange}
                    min="1"
                    required
                  />
                </div>
              </div>
              
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="location" className="form-label">Location</label>
                  <select
                    className="form-select"
                    id="location"
                    name="location"
                    value={formData.location}
                    onChange={handleInputChange}
                    required
                  >
                    {locationOptions.map(option => (
                      <option key={option.value} value={option.value}>{option.label}</option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="mb-3">
                <label htmlFor="notes" className="form-label">Notes</label>
                <textarea
                  className="form-control"
                  id="notes"
                  name="notes"
                  rows="3"
                  value={formData.notes}
                  onChange={handleInputChange}
                ></textarea>
              </div>
              
              <div className="d-flex justify-content-end">
                <button 
                  type="button" 
                  className="btn btn-outline-secondary me-2" 
                  onClick={resetForm}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Updating...
                    </>
                  ) : 'Update Table'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Tables List */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>Table Number</th>
                  <th>Capacity</th>
                  <th>Location</th>
                  <th>Notes</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTables.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="text-center py-4">
                      {searchQuery ? 'No tables match your search criteria.' : 'No tables found.'}
                    </td>
                  </tr>
                ) : (
                  filteredTables.map(table => (
                    <tr key={table._id}>
                      <td>{table.tableNumber}</td>
                      <td>{table.capacity} people</td>
                      <td>{table.location || <span className="text-muted">None</span>}</td>
                      <td>
                        {table.notes ? table.notes : <span className="text-muted">None</span>}
                      </td>
                      <td>
                        <button 
                          className="btn btn-sm btn-outline-primary"
                          onClick={() => handleEdit(table)}
                        >
                          <FiEdit2 className="me-1" />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Tables; 