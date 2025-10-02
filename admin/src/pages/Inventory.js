import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { 
  fetchInventory, 
  fetchLowStockItems, 
  addInventoryItem, 
  updateInventoryItem, 
  deleteInventoryItem 
} from '../utils/api';
import { formatDateTime } from '../utils/helpers';
import { INVENTORY_CATEGORIES } from '../utils/constants';
import { FiPlus, FiEdit2, FiTrash2, FiFilter, FiSearch, FiAlertCircle } from 'react-icons/fi';

const Inventory = () => {
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  
  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    itemName: '',
    quantity: 0,
    category: '',
    lowStockThreshold: 5
  });
  
  // Fetch inventory items on component mount
  useEffect(() => {
    fetchInventoryData();
  }, []);
  
  const fetchInventoryData = async () => {
    try {
      setLoading(true);
      const data = await fetchInventory();
      setInventoryItems(data);
    } catch (error) {
      console.error('Error fetching inventory data:', error);
      toast.error('Failed to load inventory data');
    } finally {
      setLoading(false);
    }
  };
  
  const fetchLowStock = async () => {
    try {
      setLoading(true);
      const data = await fetchLowStockItems();
      setInventoryItems(data);
      setShowLowStockOnly(true);
    } catch (error) {
      console.error('Error fetching low stock items:', error);
      toast.error('Failed to load low stock items');
    } finally {
      setLoading(false);
    }
  };
  
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'quantity' || name === 'lowStockThreshold' ? parseFloat(value) : value
    }));
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      
      if (editingItem) {
        // Update existing item
        await updateInventoryItem(editingItem._id, formData);
        toast.success('Inventory item updated successfully');
      } else {
        // Add new item
        await addInventoryItem(formData);
        toast.success('Inventory item added successfully');
      }
      
      // Reset form and refresh inventory data
      resetForm();
      fetchInventoryData();
    } catch (error) {
      console.error('Error saving inventory item:', error);
      toast.error(error.message || 'Failed to save inventory item');
    } finally {
      setLoading(false);
    }
  };
  
  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      itemName: item.itemName,
      quantity: item.quantity,
      category: item.category,
      lowStockThreshold: item.lowStockThreshold
    });
    setShowForm(true);
  };
  
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this item?')) {
      try {
        setLoading(true);
        await deleteInventoryItem(id);
        toast.success('Inventory item deleted successfully');
        
        // Refresh inventory data
        fetchInventoryData();
      } catch (error) {
        console.error('Error deleting inventory item:', error);
        toast.error('Failed to delete inventory item');
      } finally {
        setLoading(false);
      }
    }
  };
  
  const resetForm = () => {
    setEditingItem(null);
    setFormData({
      itemName: '',
      quantity: 0,
      category: '',
      lowStockThreshold: 5
    });
    setShowForm(false);
  };
  
  // Filter and search inventory items
  const filteredItems = inventoryItems.filter(item => {
    const matchesCategory = selectedCategory ? item.category === selectedCategory : true;
    const matchesSearch = item.itemName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.category.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesCategory && matchesSearch;
  });
  
  // Sort by category and then by item name
  filteredItems.sort((a, b) => {
    if (a.category !== b.category) {
      return a.category.localeCompare(b.category);
    }
    return a.itemName.localeCompare(b.itemName);
  });
  
  if (loading && inventoryItems.length === 0) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading inventory data...</p>
      </div>
    );
  }
  
  return (
    <div className="inventory">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>Inventory Management</h2>
        <div>
          <button 
            className="btn btn-outline-danger me-2" 
            onClick={showLowStockOnly ? fetchInventoryData : fetchLowStock}
          >
            <FiAlertCircle className="me-1" />
            {showLowStockOnly ? 'Show All Items' : 'Low Stock Items'}
          </button>
          <button 
            className="btn btn-primary" 
            onClick={() => setShowForm(!showForm)}
          >
            <FiPlus className="me-1" />
            Add New Item
          </button>
        </div>
      </div>
      
      {/* Filters */}
      <div className="card mb-4 border-0 shadow-sm">
        <div className="card-body">
          <div className="row">
            <div className="col-md-6 mb-3 mb-md-0">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiSearch />
                </span>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search inventory items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
            </div>
            <div className="col-md-6">
              <div className="input-group">
                <span className="input-group-text bg-light">
                  <FiFilter />
                </span>
                <select
                  className="form-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="">All Categories</option>
                  {INVENTORY_CATEGORIES.map(category => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      </div>
      
      {/* Add/Edit Form */}
      {showForm && (
        <div className="card mb-4 border-0 shadow-sm">
          <div className="card-header bg-white">
            <h5 className="mb-0">{editingItem ? 'Edit Inventory Item' : 'Add New Inventory Item'}</h5>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="itemName" className="form-label">Item Name</label>
                  <input
                    type="text"
                    className="form-control"
                    id="itemName"
                    name="itemName"
                    value={formData.itemName}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="category" className="form-label">Category</label>
                  <select
                    className="form-select"
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="" disabled>Select a category</option>
                    {INVENTORY_CATEGORIES.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="quantity" className="form-label">Quantity</label>
                  <input
                    type="number"
                    className="form-control"
                    id="quantity"
                    name="quantity"
                    value={formData.quantity}
                    onChange={handleInputChange}
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="lowStockThreshold" className="form-label">Low Stock Threshold</label>
                  <input
                    type="number"
                    className="form-control"
                    id="lowStockThreshold"
                    name="lowStockThreshold"
                    value={formData.lowStockThreshold}
                    onChange={handleInputChange}
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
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
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                      Saving...
                    </>
                  ) : (
                    editingItem ? 'Update Item' : 'Add Item'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      
      {/* Inventory Table */}
      <div className="card border-0 shadow-sm">
        <div className="card-body">
          <div className="table-responsive">
            <table className="table table-hover">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Category</th>
                  <th>Quantity</th>
                  <th>Status</th>
                  <th>Last Updated</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="text-center py-4">
                      {searchQuery || selectedCategory ? 
                        'No items match your search criteria.' : 
                        'No inventory items found.'}
                    </td>
                  </tr>
                ) : (
                  filteredItems.map(item => (
                    <tr key={item._id}>
                      <td>{item.itemName}</td>
                      <td>{item.category}</td>
                      <td>
                        <span className={item.quantity <= item.lowStockThreshold ? 'text-danger fw-bold' : ''}>
                          {item.quantity}
                        </span>
                      </td>
                      <td>
                        {item.quantity <= item.lowStockThreshold ? (
                          <span className="badge bg-danger">Low Stock</span>
                        ) : (
                          <span className="badge bg-success">In Stock</span>
                        )}
                      </td>
                      <td>{formatDateTime(item.lastUpdated || item.createdAt)}</td>
                      <td>
                        <button 
                          className="btn btn-sm btn-outline-primary me-2"
                          onClick={() => handleEdit(item)}
                        >
                          <FiEdit2 />
                        </button>
                        <button 
                          className="btn btn-sm btn-outline-danger"
                          onClick={() => handleDelete(item._id)}
                        >
                          <FiTrash2 />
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

export default Inventory; 