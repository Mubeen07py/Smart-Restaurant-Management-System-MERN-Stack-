import axios from 'axios';

// Base API URL - use absolute URL to target port 5001 directly
const API_URL = 'http://localhost:5001/api';

// Print the API URL to console for debugging
console.log('API URL configured as:', API_URL);

// Create an axios instance with default configuration
const axiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  },
  withCredentials: false // Important for CORS
});

// Set auth token handler now works with our axios instance
export const setAuthToken = (token) => {
  if (token) {
    axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    console.log('Token set in headers');
  } else {
    delete axiosInstance.defaults.headers.common['Authorization'];
    delete axios.defaults.headers.common['Authorization'];
    console.log('Token removed from headers');
  }
};

// Account API calls
export const fetchAccounts = async () => {
  try {
    const token = localStorage.getItem('adminToken');
    console.log('Fetching accounts with API URL:', `${API_URL}/admin/accounts`);
    
    // Use our axios instance
    const response = await axiosInstance.get('/admin/accounts', {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Fetch accounts response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error fetching accounts:', error);
    console.error('Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message
    });
    
    // If we received a response with data, use that; otherwise, create a generic error
    if (error.response && error.response.data) {
      throw error.response.data;
    } else {
      throw { message: error.message || 'Error fetching accounts' };
    }
  }
};

export const createAccount = async (accountData) => {
  try {
    const token = localStorage.getItem('adminToken');
    console.log('Creating account with API URL:', `${API_URL}/admin/accounts`);
    console.log('Token available:', token ? 'Yes' : 'No');
    
    // Validate required fields
    if (!accountData.name || !accountData.accountNumber) {
      throw new Error('Account name and number are required');
    }
    
    // Create a proper payload with typed values
    const payload = {
      name: String(accountData.name || '').trim(),
      accountNumber: String(accountData.accountNumber || '').trim(),
      type: String(accountData.type || 'Cash'),
      balance: Number(accountData.balance || 0),
      description: String(accountData.description || '').trim(),
      isActive: true
    };
    
    console.log('Account data being sent:', payload);
    
    // Use our axios instance
    const response = await axiosInstance.post('/admin/accounts', payload, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Create account response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error creating account:', error);
    console.error('Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message,
      config: error.config
    });
    
    // If we received a response with data, use that; otherwise, create a generic error
    if (error.response && error.response.data) {
      throw error.response.data;
    } else {
      throw { message: error.message || 'Error creating account' };
    }
  }
};

export const updateAccount = async (id, accountData) => {
  try {
    const token = localStorage.getItem('adminToken');
    console.log('Updating account with API URL:', `${API_URL}/admin/accounts/${id}`);
    console.log('Token available:', token ? 'Yes' : 'No');
    
    // Validate required fields
    if (!accountData.name || !accountData.accountNumber) {
      throw new Error('Account name and number are required');
    }
    
    // Create a proper payload with typed values
    const payload = {
      name: String(accountData.name || '').trim(),
      accountNumber: String(accountData.accountNumber || '').trim(),
      type: String(accountData.type || 'Cash'),
      balance: Number(accountData.balance || 0),
      description: String(accountData.description || '').trim(),
      isActive: accountData.isActive !== undefined ? Boolean(accountData.isActive) : true
    };
    
    console.log('Account data being sent for update:', payload);
    
    // Use our axios instance
    const response = await axiosInstance.put(`/admin/accounts/${id}`, payload, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Update account response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error updating account:', error);
    console.error('Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message,
      config: error.config
    });
    
    // If we received a response with data, use that; otherwise, create a generic error
    if (error.response && error.response.data) {
      throw error.response.data;
    } else {
      throw { message: error.message || 'Error updating account' };
    }
  }
};

export const deleteAccount = async (id) => {
  try {
    const token = localStorage.getItem('adminToken');
    console.log('Deleting account with API URL:', `${API_URL}/admin/accounts/${id}`);
    
    // Use our axios instance
    const response = await axiosInstance.delete(`/admin/accounts/${id}`, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Delete account response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error deleting account:', error);
    console.error('Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message
    });
    
    // If we received a response with data, use that; otherwise, create a generic error
    if (error.response && error.response.data) {
      throw error.response.data;
    } else {
      throw { message: error.message || 'Error deleting account' };
    }
  }
};

export const adjustAccountBalance = async (id, adjustmentData) => {
  try {
    const token = localStorage.getItem('adminToken');
    console.log('Adjusting account balance with API URL:', `${API_URL}/admin/accounts/${id}/adjust-balance`);
    console.log('Token available:', token ? 'Yes' : 'No');
    
    // Create a proper payload with typed values
    const payload = {
      newBalance: Number(adjustmentData.newBalance || 0),
      reason: String(adjustmentData.reason || '')
    };
    
    console.log('Adjustment data being sent:', payload);
    
    // Use our axios instance
    const response = await axiosInstance.post(`/admin/accounts/${id}/adjust-balance`, payload, {
      headers: {
        'Authorization': `Bearer ${token}`
      }
    });
    
    console.log('Adjust balance response:', response.data);
    return response.data;
  } catch (error) {
    console.error('Error adjusting account balance:', error);
    console.error('Error details:', {
      status: error.response?.status,
      statusText: error.response?.statusText,
      message: error.response?.data?.message || error.message,
      config: error.config
    });
    
    // If we received a response with data, use that; otherwise, create a generic error
    if (error.response && error.response.data) {
      throw error.response.data;
    } else {
      throw { message: error.message || 'Error adjusting account balance' };
    }
  }
};

// Inventory API calls
export const fetchInventory = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/inventory`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching inventory' };
  }
};

export const fetchLowStockItems = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/inventory/low-stock`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching low stock items' };
  }
};

export const addInventoryItem = async (itemData) => {
  try {
    const response = await axios.post(`${API_URL}/admin/inventory`, itemData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error adding inventory item' };
  }
};

export const updateInventoryItem = async (id, itemData) => {
  try {
    const response = await axios.put(`${API_URL}/admin/inventory/${id}`, itemData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating inventory item' };
  }
};

export const deleteInventoryItem = async (id) => {
  try {
    const response = await axios.delete(`${API_URL}/admin/inventory/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error deleting inventory item' };
  }
};

// Menu API calls
export const fetchMenu = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/menu`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching menu items' };
  }
};

export const addMenuItem = async (itemData) => {
  try {
    const response = await axios.post(`${API_URL}/admin/menu`, itemData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error adding menu item' };
  }
};

export const updateMenuItem = async (id, itemData) => {
  try {
    const response = await axios.put(`${API_URL}/admin/menu/${id}`, itemData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating menu item' };
  }
};

export const deleteMenuItem = async (id) => {
  try {
    const response = await axios.delete(`${API_URL}/admin/menu/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error deleting menu item' };
  }
};

export const toggleMenuItemAvailability = async (id, isAvailable) => {
  try {
    const response = await axios.put(`${API_URL}/admin/menu/${id}/availability`, { isAvailable });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating menu item availability' };
  }
};

// Upload menu item image
export const uploadMenuItemImage = async (imageFile) => {
  try {
    const formData = new FormData();
    formData.append('image', imageFile);

    const response = await axios.post(`${API_URL}/admin/menu/upload`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data'
      }
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error uploading image' };
  }
};

// Delete menu item image
export const deleteMenuItemImage = async (filename) => {
  try {
    const response = await axios.delete(`${API_URL}/admin/menu/upload`, {
      data: { filename }
    });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error deleting image' };
  }
};

// Reservation API calls
export const fetchReservations = async (params = {}) => {
  try {
    const response = await axios.get(`${API_URL}/admin/reservations`, { params });
    
    // Check if response.data is an object with a reservations property
    if (response.data && response.data.reservations && Array.isArray(response.data.reservations)) {
      return response.data.reservations;
    } 
    // Fallback for direct array response
    else if (Array.isArray(response.data)) {
      return response.data;
    } 
    // Error case
    else {
      console.error('Expected array or object with reservations array but received:', response.data);
      return [];
    }
  } catch (error) {
    console.error('Error fetching reservations:', error);
    return []; // Return empty array instead of throwing
  }
};

export const updateReservationStatus = async (id, status) => {
  try {
    const response = await axios.put(`${API_URL}/admin/reservations/${id}/status`, { status });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating reservation status' };
  }
};

export const cancelReservation = async (id) => {
  try {
    const response = await axios.put(`${API_URL}/admin/reservations/${id}/cancel`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error cancelling reservation' };
  }
};

// Order API calls
export const fetchOrders = async (params = {}) => {
  try {
    const response = await axios.get(`${API_URL}/admin/orders`, { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching orders' };
  }
};

export const fetchOrder = async (id) => {
  try {
    const response = await axios.get(`${API_URL}/admin/orders/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching order details' };
  }
};

export const updateOrderStatus = async (id, status) => {
  try {
    const response = await axios.put(`${API_URL}/admin/orders/${id}/status`, { status });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating order status' };
  }
};

export const createOrder = async (orderData) => {
  try {
    const response = await axios.post(`${API_URL}/admin/orders`, orderData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error creating order' };
  }
};

export const generateOrderBill = async (id) => {
  try {
    const response = await axios.get(`${API_URL}/admin/orders/${id}/bill`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error generating order bill' };
  }
};

// Kitchen API calls
export const issueStock = async (items) => {
  try {
    const response = await axios.put(`${API_URL}/admin/kitchen/issue-stock`, { items });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error issuing stock' };
  }
};

export const fetchKitchenIssueHistory = async (params = {}) => {
  try {
    const response = await axios.get(`${API_URL}/admin/kitchen/issue-history`, { params });
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching kitchen issue history' };
  }
};

export const fetchKitchenIssuedItems = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/kitchen/issued-items`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching kitchen issued items' };
  }
};

export const generateKitchenIssueReport = async (params = {}) => {
  try {
    // Use axios with responseType 'blob' to get binary data directly
    const response = await axios.get(`${API_URL}/admin/kitchen/issue-report`, {
      params,
      responseType: 'blob'  // Important: This tells axios to handle the response as binary data
    });
    
    // Create a blob URL from the PDF data
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    
    // Create a filename with timestamp
    const filename = `kitchen-issue-report-${Date.now()}.pdf`;
    
    // Create an invisible anchor element to trigger download
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    link.style.display = 'none';
    
    // Add to body, click and remove
    document.body.appendChild(link);
    link.click();
    
    // Clean up by removing the link and revoking the blob URL
    setTimeout(() => {
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    }, 100);
    
    return { success: true, message: 'Report downloaded successfully' };
  } catch (error) {
    console.error('Error generating report:', error);
    throw { message: 'Failed to generate kitchen issue report' };
  }
};

// Dashboard API calls
export const fetchDashboardSummary = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/dashboard/summary`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching dashboard summary' };
  }
};

export const fetchTableStatus = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/dashboard/tables-status`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching table status' };
  }
};

export const fetchRevenueStats = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/dashboard/revenue`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching revenue statistics' };
  }
};

// Table API calls
export const fetchTables = async () => {
  try {
    const response = await axios.get(`${API_URL}/admin/tables`);
    
    // Ensure the response data is an array
    if (Array.isArray(response.data)) {
      // For each table, check if it has a current reservation
      // If it doesn't have a status field, default to 'Available'
      return response.data.map(table => ({
        ...table,
        status: table.status || 'Available'
      }));
    } else {
      console.error('Expected array but received:', response.data);
      return [];
    }
  } catch (error) {
    console.error('Error fetching tables:', error);
    return []; // Return empty array instead of throwing
  }
};

export const fetchTable = async (id) => {
  try {
    const response = await axios.get(`${API_URL}/admin/tables/${id}`);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error fetching table' };
  }
};

export const updateTable = async (id, tableData) => {
  try {
    const response = await axios.put(`${API_URL}/admin/tables/${id}`, tableData);
    return response.data;
  } catch (error) {
    throw error.response?.data || { message: 'Error updating table' };
  }
}; 