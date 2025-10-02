import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { fetchMenu, addMenuItem, updateMenuItem, deleteMenuItem, toggleMenuItemAvailability, uploadMenuItemImage, deleteMenuItemImage } from '../utils/api';
import { formatCurrency } from '../utils/helpers';
import { MENU_CATEGORIES } from '../utils/constants';
import { FiPlus, FiEdit2, FiTrash2, FiFilter, FiSearch, FiToggleLeft, FiToggleRight, FiUpload, FiX } from 'react-icons/fi';

const Menu = () => {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [imageUploading, setImageUploading] = useState(false);
  
  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    price: 0,
    category: 'Main Course',
    imageUrl: '',
    isAvailable: true
  });
  
  // Fetch menu items on component mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        const menuData = await fetchMenu();
        setMenuItems(menuData);
      } catch (error) {
        console.error('Error fetching data:', error);
        toast.error('Failed to load menu data');
      } finally {
        setLoading(false);
      }
    };
    
    fetchData();
  }, []);
  
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : 
              name === 'price' ? parseFloat(value) : value
    }));
  };
  
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    
    // Validate file type
    const validImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!validImageTypes.includes(file.type)) {
      toast.error('Please upload a valid image file (JPEG, PNG, GIF, WEBP)');
      return;
    }
    
    // Validate file size (5MB limit)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image size must be less than 5MB');
      return;
    }
    
    try {
      setImageUploading(true);
      
      // If there's an existing image, delete it first
      if (formData.imageUrl) {
        const filename = formData.imageUrl.split('/').pop();
        try {
          await deleteMenuItemImage(filename);
        } catch (error) {
          console.error('Error deleting previous image:', error);
          // Continue with upload even if delete fails
        }
      }
      
      // Upload the new image
      const result = await uploadMenuItemImage(file);
      
      // Update form data with new image URL
      setFormData(prev => ({
        ...prev,
        imageUrl: result.imageUrl
      }));
      
      toast.success('Image uploaded successfully');
    } catch (error) {
      console.error('Error uploading image:', error);
      toast.error(error.message || 'Failed to upload image');
    } finally {
      setImageUploading(false);
    }
  };
  
  const handleRemoveImage = async () => {
    try {
      if (!formData.imageUrl) return;
      
      setImageUploading(true);
      
      // Extract filename from imageUrl
      const filename = formData.imageUrl.split('/').pop();
      
      // Delete the image
      await deleteMenuItemImage(filename);
      
      // Clear the imageUrl in form data
      setFormData(prev => ({
        ...prev,
        imageUrl: ''
      }));
      
      toast.success('Image removed successfully');
    } catch (error) {
      console.error('Error removing image:', error);
      toast.error(error.message || 'Failed to remove image');
    } finally {
      setImageUploading(false);
    }
  };
  
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      setLoading(true);
      
      if (editingItem) {
        // Update existing item
        await updateMenuItem(editingItem._id, formData);
        toast.success('Menu item updated successfully');
      } else {
        // Add new item
        await addMenuItem(formData);
        toast.success('Menu item added successfully');
      }
      
      // Reset form and refresh menu data
      resetForm();
      const menuData = await fetchMenu();
      setMenuItems(menuData);
    } catch (error) {
      console.error('Error saving menu item:', error);
      toast.error(error.message || 'Failed to save menu item');
    } finally {
      setLoading(false);
    }
  };
  
  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      description: item.description,
      price: item.price,
      category: item.category,
      imageUrl: item.imageUrl || '',
      isAvailable: item.isAvailable
    });
    setShowForm(true);
  };
  
  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this menu item?')) {
      try {
        setLoading(true);
        
        // Get the item to access its imageUrl
        const itemToDelete = menuItems.find(item => item._id === id);
        
        // Delete the menu item
        await deleteMenuItem(id);
        
        // If the item had an image, delete it too
        if (itemToDelete?.imageUrl) {
          const filename = itemToDelete.imageUrl.split('/').pop();
          try {
            await deleteMenuItemImage(filename);
          } catch (error) {
            console.error('Error deleting image file:', error);
            // Continue even if image delete fails
          }
        }
        
        toast.success('Menu item deleted successfully');
        
        // Refresh menu data
        const menuData = await fetchMenu();
        setMenuItems(menuData);
      } catch (error) {
        console.error('Error deleting menu item:', error);
        toast.error('Failed to delete menu item');
      } finally {
        setLoading(false);
      }
    }
  };
  
  const handleToggleAvailability = async (id, currentStatus) => {
    try {
      await toggleMenuItemAvailability(id, !currentStatus);
      
      // Update local state
      setMenuItems(prev => 
        prev.map(item => 
          item._id === id ? { ...item, isAvailable: !currentStatus } : item
        )
      );
      
      toast.success(`Menu item ${!currentStatus ? 'enabled' : 'disabled'} successfully`);
    } catch (error) {
      console.error('Error toggling menu item availability:', error);
      toast.error('Failed to update menu item status');
    }
  };
  
  const resetForm = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      description: '',
      price: 0,
      category: 'Main Course',
      imageUrl: '',
      isAvailable: true
    });
    setShowForm(false);
  };
  
  // Filter menu items
  const filteredItems = menuItems.filter(item => {
    const matchesCategory = selectedCategory ? item.category === selectedCategory : true;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          item.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    return matchesCategory && matchesSearch;
  });
  
  // Sort by category and then by name
  filteredItems.sort((a, b) => {
    if (a.category !== b.category) {
      return a.category.localeCompare(b.category);
    }
    return a.name.localeCompare(b.name);
  });
  
  if (loading && menuItems.length === 0) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-2">Loading menu data...</p>
      </div>
    );
  }
  
  return (
    <div className="menu">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h2>Menu Management</h2>
        <button 
          className="btn btn-primary" 
          onClick={() => setShowForm(!showForm)}
        >
          <FiPlus className="me-1" />
          Add New Item
        </button>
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
                  placeholder="Search menu items..."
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
                  {MENU_CATEGORIES.map(category => (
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
            <h5 className="mb-0">{editingItem ? 'Edit Menu Item' : 'Add New Menu Item'}</h5>
          </div>
          <div className="card-body">
            <form onSubmit={handleSubmit}>
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="name" className="form-label">Item Name</label>
                  <input
                    type="text"
                    className="form-control"
                    id="name"
                    name="name"
                    value={formData.name}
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
                    {MENU_CATEGORIES.map(category => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              
              <div className="mb-3">
                <label htmlFor="description" className="form-label">Description</label>
                <textarea
                  className="form-control"
                  id="description"
                  name="description"
                  rows="3"
                  value={formData.description}
                  onChange={handleInputChange}
                  required
                ></textarea>
              </div>
              
              <div className="row mb-3">
                <div className="col-md-6">
                  <label htmlFor="price" className="form-label">Price (LKR)</label>
                  <input
                    type="number"
                    className="form-control"
                    id="price"
                    name="price"
                    value={formData.price}
                    onChange={handleInputChange}
                    step="0.01"
                    min="0"
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label htmlFor="image" className="form-label">Item Image</label>
                  <div className="d-flex flex-column">
                    {formData.imageUrl ? (
                      <div className="position-relative mb-2">
                        <img 
                          src={`${window.location.origin}${formData.imageUrl}`}
                          alt="Menu item preview"
                          className="img-thumbnail"
                          style={{ height: "150px", objectFit: "cover" }}
                        />
                        <button 
                          type="button" 
                          className="btn btn-sm btn-danger position-absolute top-0 end-0 m-1"
                          onClick={handleRemoveImage}
                          disabled={imageUploading}
                        >
                          <FiX />
                        </button>
                      </div>
                    ) : (
                      <div className="input-group">
                        <input
                          type="file"
                          className="form-control"
                          id="image"
                          accept="image/*"
                          onChange={handleImageUpload}
                          disabled={imageUploading}
                        />
                        <label 
                          className="input-group-text bg-primary text-white"
                          htmlFor="image"
                        >
                          {imageUploading ? (
                            <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                          ) : (
                            <FiUpload />
                          )}
                        </label>
                      </div>
                    )}
                    {!formData.imageUrl && (
                      <small className="text-muted mt-1">
                        Select an image file (JPEG, PNG, GIF, WEBP - max 5MB)
                      </small>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="mb-3">
                <div className="form-check form-switch">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="isAvailable"
                    name="isAvailable"
                    checked={formData.isAvailable}
                    onChange={handleInputChange}
                  />
                  <label className="form-check-label" htmlFor="isAvailable">
                    Available for Order
                  </label>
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
                  disabled={loading || imageUploading}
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
      
      {/* Menu Items */}
      <div className="row">
        {filteredItems.length === 0 ? (
          <div className="col-12">
            <div className="alert alert-info text-center">
              {searchQuery || selectedCategory ? 
                'No menu items match your search criteria.' : 
                'No menu items found. Add your first menu item!'}
            </div>
          </div>
        ) : (
          filteredItems.map(item => (
            <div key={item._id} className="col-md-6 col-lg-4 mb-4">
              <div className={`card border-0 shadow-sm h-100 ${!item.isAvailable ? 'bg-light' : ''}`}>
                {item.imageUrl && (
                  <img 
                    src={`${window.location.origin}${item.imageUrl}`} 
                    className="card-img-top" 
                    alt={item.name}
                    style={{ height: '180px', objectFit: 'cover' }}
                  />
                )}
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <h5 className="card-title mb-0">{item.name}</h5>
                    <span className="badge bg-primary">{item.category}</span>
                  </div>
                  <p className="card-text small mb-2">{item.description}</p>
                  <p className="fw-bold mb-0">{formatCurrency(item.price)}</p>
                  
                  <div className="mt-3">
                    <span className={`badge ${item.isAvailable ? 'bg-success' : 'bg-danger'}`}>
                      {item.isAvailable ? 'Available' : 'Not Available'}
                    </span>
                  </div>
                </div>
                <div className="card-footer bg-transparent border-top-0">
                  <div className="d-flex justify-content-between">
                    <div>
                      <button 
                        className="btn btn-sm btn-outline-primary me-2" 
                        onClick={() => handleEdit(item)}
                      >
                        <FiEdit2 className="me-1" />
                        Edit
                      </button>
                      <button 
                        className="btn btn-sm btn-outline-danger" 
                        onClick={() => handleDelete(item._id)}
                      >
                        <FiTrash2 className="me-1" />
                        Delete
                      </button>
                    </div>
                    <button 
                      className={`btn btn-sm ${item.isAvailable ? 'btn-outline-warning' : 'btn-outline-success'}`}
                      onClick={() => handleToggleAvailability(item._id, item.isAvailable)}
                    >
                      {item.isAvailable ? (
                        <>
                          <FiToggleRight className="me-1" />
                          Disable
                        </>
                      ) : (
                        <>
                          <FiToggleLeft className="me-1" />
                          Enable
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Menu; 