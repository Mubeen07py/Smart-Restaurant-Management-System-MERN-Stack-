import React, { useState, useEffect } from 'react';
import { toast } from 'react-toastify';
import { fetchInventory, issueStock, fetchKitchenIssueHistory, generateKitchenIssueReport } from '../utils/api';
import { formatDateTime } from '../utils/helpers';
import { INVENTORY_CATEGORIES } from '../utils/constants';
import { FiCheckSquare, FiFilter, FiSearch, FiPlus, FiTrash2, FiFileText, FiCalendar } from 'react-icons/fi';

const Kitchen = () => {
  const [inventoryItems, setInventoryItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [kitchenIssues, setKitchenIssues] = useState([]);
  const [issueNote, setIssueNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('issue'); // 'issue' or 'history'
  const [historyData, setHistoryData] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [generatingReport, setGeneratingReport] = useState(false);
  
  // Fetch inventory items on component mount
  useEffect(() => {
    fetchInventoryData();
  }, []);
  
  // Fetch history data when tab changes to history
  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistoryData();
    }
  }, [activeTab]);
  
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

  const fetchHistoryData = async () => {
    try {
      setHistoryLoading(true);
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      const data = await fetchKitchenIssueHistory(params);
      setHistoryData(data);
    } catch (error) {
      console.error('Error fetching kitchen issue history:', error);
      toast.error('Failed to load issue history');
    } finally {
      setHistoryLoading(false);
    }
  };
  
  const handleGenerateReport = async () => {
    try {
      setGeneratingReport(true);
      const params = {};
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      
      // The report will be downloaded directly by the API function
      await generateKitchenIssueReport(params);
      toast.success('Report downloaded successfully');
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error(error.message || 'Failed to generate report');
    } finally {
      setGeneratingReport(false);
    }
  };
  
  const handleAddToIssue = (item) => {
    // Check if item is already in the issues list
    const existingIndex = kitchenIssues.findIndex(issue => issue.inventoryId === item._id);
    
    if (existingIndex >= 0) {
      // If already in list, update quantity
      const updatedIssues = [...kitchenIssues];
      updatedIssues[existingIndex].quantity += 1;
      setKitchenIssues(updatedIssues);
    } else {
      // If not in list, add it
      setKitchenIssues([
        ...kitchenIssues,
        {
          inventoryId: item._id,
          itemName: item.itemName,
          quantity: 1,
          available: item.quantity
        }
      ]);
    }
  };
  
  const handleQuantityChange = (index, value) => {
    const newValue = parseFloat(value);
    if (isNaN(newValue) || newValue <= 0) return;
    
    const updatedIssues = [...kitchenIssues];
    updatedIssues[index].quantity = Math.min(newValue, updatedIssues[index].available);
    setKitchenIssues(updatedIssues);
  };
  
  const handleRemoveIssue = (index) => {
    const updatedIssues = [...kitchenIssues];
    updatedIssues.splice(index, 1);
    setKitchenIssues(updatedIssues);
  };
  
  const handleSubmitIssue = async () => {
    // Validate if there are any items to issue
    if (kitchenIssues.length === 0) {
      toast.warn('Please add items to issue');
      return;
    }
    
    // Check if any items exceed available quantity
    const invalidItems = kitchenIssues.filter(item => item.quantity > item.available);
    if (invalidItems.length > 0) {
      toast.error(`Some items exceed available quantity: ${invalidItems.map(i => i.itemName).join(', ')}`);
      return;
    }
    
    try {
      setIsSubmitting(true);
      
      // Format data for API
      const issueData = {
        items: kitchenIssues.map(item => ({
          inventoryId: item.inventoryId,
          quantity: item.quantity,
          notes: issueNote
        }))
      };
      
      // Call API to issue stock
      const result = await issueStock(issueData.items);
      
      toast.success('Stock issued successfully');
      setKitchenIssues([]);
      setIssueNote('');
      
      // Refresh inventory data
      fetchInventoryData();
    } catch (error) {
      console.error('Error issuing stock:', error);
      toast.error(error.message || 'Failed to issue stock');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Filter inventory items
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
  
  // Calculate total items to be issued
  const totalItems = kitchenIssues.reduce((sum, item) => sum + item.quantity, 0);
  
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
    <div className="kitchen">
      <h2 className="mb-4">Kitchen Stock Management</h2>
      
      {/* Navigation Tabs */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'issue' ? 'active' : ''}`}
            onClick={() => setActiveTab('issue')}
          >
            Stock Issue
          </button>
        </li>
        <li className="nav-item">
          <button 
            className={`nav-link ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => setActiveTab('history')}
          >
            Issue History
          </button>
        </li>
      </ul>
      
      {activeTab === 'issue' ? (
        <div className="row">
          {/* Left side - Inventory Items */}
          <div className="col-lg-8 mb-4">
            <div className="card border-0 shadow-sm h-100">
              <div className="card-header bg-white">
                <h5 className="mb-0">Available Inventory</h5>
              </div>
              <div className="card-body">
                {/* Filters */}
                <div className="row mb-3">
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
                
                {/* Inventory Table */}
                <div className="table-responsive">
                  <table className="table table-hover">
                    <thead>
                      <tr>
                        <th>Item Name</th>
                        <th>Category</th>
                        <th>Available</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredItems.length === 0 ? (
                        <tr>
                          <td colSpan="5" className="text-center py-4">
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
                            <td className={item.quantity <= item.lowStockThreshold ? 'text-danger fw-bold' : ''}>
                              {item.quantity}
                            </td>
                            <td>
                              <button 
                                className="btn btn-sm btn-primary"
                                onClick={() => handleAddToIssue(item)}
                                disabled={item.quantity <= 0}
                              >
                                <FiPlus className="me-1" />
                                Add to Issue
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
          
          {/* Right side - Issue Form */}
          <div className="col-lg-4">
            <div className="card border-0 shadow-sm">
              <div className="card-header bg-white">
                <h5 className="mb-0">Kitchen Issue Form</h5>
              </div>
              <div className="card-body">
                {kitchenIssues.length === 0 ? (
                  <div className="text-center py-4 text-muted">
                    <p>No items added to issue yet.</p>
                    <p className="small">Add items from the inventory list.</p>
                  </div>
                ) : (
                  <>
                    <div className="table-responsive mb-3">
                      <table className="table table-sm">
                        <thead>
                          <tr>
                            <th>Item</th>
                            <th>Quantity</th>
                            <th></th>
                          </tr>
                        </thead>
                        <tbody>
                          {kitchenIssues.map((item, index) => (
                            <tr key={index}>
                              <td>{item.itemName}</td>
                              <td>
                                <div className="input-group input-group-sm">
                                  <input
                                    type="number"
                                    className="form-control"
                                    value={item.quantity}
                                    onChange={(e) => handleQuantityChange(index, e.target.value)}
                                    min="0.01"
                                    max={item.available}
                                    step="0.01"
                                  />
                                </div>
                                {item.quantity > item.available && (
                                  <small className="text-danger">Exceeds available amount</small>
                                )}
                              </td>
                              <td>
                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => handleRemoveIssue(index)}
                                >
                                  <FiTrash2 />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    
                    <div className="mb-3">
                      <label htmlFor="issueNote" className="form-label">Notes (Optional)</label>
                      <textarea
                        id="issueNote"
                        className="form-control"
                        rows="3"
                        value={issueNote}
                        onChange={(e) => setIssueNote(e.target.value)}
                        placeholder="Enter any additional notes about this issue..."
                      ></textarea>
                    </div>
                    
                    <div className="d-grid">
                      <button
                        className="btn btn-primary"
                        onClick={handleSubmitIssue}
                        disabled={isSubmitting || kitchenIssues.length === 0}
                      >
                        {isSubmitting ? (
                          <>
                            <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                            Processing...
                          </>
                        ) : (
                          <>
                            <FiCheckSquare className="me-2" />
                            Issue {totalItems} Item{totalItems !== 1 ? 's' : ''} to Kitchen
                          </>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
            
            {/* Info card */}
            <div className="card border-0 shadow-sm mt-4">
              <div className="card-header bg-white">
                <h5 className="mb-0">Kitchen Stock Guide</h5>
              </div>
              <div className="card-body">
                <div className="mb-3">
                  <h6 className="text-primary">How to Issue Stock</h6>
                  <ol className="small ps-3">
                    <li>Select items from the inventory list</li>
                    <li>Adjust quantities as needed</li>
                    <li>Add notes if necessary</li>
                    <li>Click "Issue to Kitchen" to complete</li>
                  </ol>
                </div>
                <div>
                  <h6 className="text-primary">Important Notes</h6>
                  <ul className="small ps-3">
                    <li>Issuing stock will reduce inventory quantities</li>
                    <li>Items with zero quantity cannot be issued</li>
                    <li>All transactions are logged for audit purposes</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Issue History Tab Content */
        <div className="row">
          <div className="col-12">
            <div className="card border-0 shadow-sm mb-4">
              <div className="card-header bg-white d-flex justify-content-between align-items-center">
                <h5 className="mb-0">Kitchen Stock Issue History</h5>
                <div>
                  <button 
                    className="btn btn-success ms-2"
                    onClick={handleGenerateReport}
                    disabled={generatingReport}
                  >
                    {generatingReport ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Generating...
                      </>
                    ) : (
                      <>
                        <FiFileText className="me-2" />
                        Generate Report
                      </>
                    )}
                  </button>
                </div>
              </div>
              <div className="card-body">
                {/* Date filters */}
                <div className="row mb-4">
                  <div className="col-md-5">
                    <div className="input-group">
                      <span className="input-group-text bg-light">
                        <FiCalendar />
                      </span>
                      <input
                        type="date"
                        className="form-control"
                        placeholder="Start Date"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                      />
                      <span className="input-group-text">From</span>
                    </div>
                  </div>
                  <div className="col-md-5">
                    <div className="input-group">
                      <span className="input-group-text bg-light">
                        <FiCalendar />
                      </span>
                      <input
                        type="date"
                        className="form-control"
                        placeholder="End Date"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                      />
                      <span className="input-group-text">To</span>
                    </div>
                  </div>
                  <div className="col-md-2">
                    <button 
                      className="btn btn-primary w-100"
                      onClick={fetchHistoryData}
                      disabled={historyLoading}
                    >
                      {historyLoading ? (
                        <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>
                      ) : (
                        <FiFilter className="me-2" />
                      )}
                      Filter
                    </button>
                  </div>
                </div>
                
                {/* History table */}
                {historyLoading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                    <p className="mt-2">Loading history data...</p>
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover">
                      <thead>
                        <tr>
                          <th>Date & Time</th>
                          <th>Item</th>
                          <th>Category</th>
                          <th>Previous Qty</th>
                          <th>Issued Qty</th>
                          <th>New Qty</th>
                          <th>Notes</th>
                          <th>Performed By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {historyData.length === 0 ? (
                          <tr>
                            <td colSpan="8" className="text-center py-4">
                              No issue history found for the selected period.
                            </td>
                          </tr>
                        ) : (
                          historyData.map(activity => (
                            <tr key={activity._id}>
                              <td>{formatDateTime(activity.createdAt)}</td>
                              <td>{activity.inventoryItem?.itemName || 'Unknown'}</td>
                              <td>{activity.inventoryItem?.category || 'Unknown'}</td>
                              <td>{activity.previousQuantity}</td>
                              <td className="text-danger">{Math.abs(activity.change)}</td>
                              <td>{activity.newQuantity}</td>
                              <td>{activity.notes}</td>
                              <td>{activity.performedBy}</td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Kitchen; 