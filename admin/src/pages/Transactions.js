import React, { useState, useEffect, useContext } from 'react';
import { Card, Button, Table, Form, Row, Col, Badge, Modal, Spinner, Alert, Tabs, Tab } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { FaPlus, FaEdit, FaTrash, FaFileDownload, FaFilter, FaSearch } from 'react-icons/fa';
import { formatCurrency, formatDate } from '../utils/format';
import * as apiService from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';

// Get the API URL from the environment variable or use default
const API_URL = process.env.REACT_APP_API_URL || '/api';

const Transactions = () => {
  // Auth context for token
  const { token } = useContext(AuthContext);
  
  // State
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add');
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [formErrors, setFormErrors] = useState({});
  
  // Filter state
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    type: '',
    category: '',
    account: '',
    minAmount: '',
    maxAmount: ''
  });
  
  // Form state for add/edit
  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    description: '',
    amount: '',
    type: 'Expense',
    category: 'Other',
    account: '',
    toAccount: '',
    paymentMethod: 'Cash',
    reference: '',
    notes: '',
    attachments: []
  });

  // Transaction types and categories
  const transactionTypes = ['Income', 'Expense', 'Transfer'];
  const categories = [
    'Food', 'Utilities', 'Rent', 'Salaries', 'Inventory', 
    'Sales', 'Marketing', 'Maintenance', 'Equipment', 
    'Taxes', 'Insurance', 'Other'
  ];
  const paymentMethods = ['Cash', 'Bank Transfer', 'Credit Card', 'Check', 'Other'];

  // Fetch transactions and accounts on component mount
  useEffect(() => {
    fetchAccounts();
    fetchTransactions();
  }, []);

  // Fetch accounts from API
  const fetchAccounts = async () => {
    try {
      const response = await axios.get(`${API_URL}/admin/accounts`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      // Ensure accounts is always an array
      if (Array.isArray(response.data)) {
        setAccounts(response.data);
      } else if (response.data && typeof response.data === 'object' && Array.isArray(response.data.accounts)) {
        // Handle case where API returns { accounts: [...] }
        setAccounts(response.data.accounts);
      } else {
        console.error('Expected array of accounts but received:', response.data);
        setAccounts([]);
      }
    } catch (error) {
      console.error('Error fetching accounts:', error);
      toast.error('Failed to load accounts');
      setAccounts([]);
    }
  };

  // Fetch transactions from API
  const fetchTransactions = async (filterParams = {}) => {
    try {
      setLoading(true);
      
      // Build query params
      const params = new URLSearchParams();
      Object.entries(filterParams).forEach(([key, value]) => {
        if (value) params.append(key, value);
      });
      
      const response = await axios.get(`${API_URL}/admin/transactions?${params.toString()}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      // Ensure transactions is always an array
      if (Array.isArray(response.data)) {
        setTransactions(response.data);
      } else if (response.data && typeof response.data === 'object' && Array.isArray(response.data.transactions)) {
        // Handle case where API returns { transactions: [...] }
        setTransactions(response.data.transactions);
      } else {
        console.error('Expected array of transactions but received:', response.data);
        setTransactions([]);
      }
    } catch (error) {
      console.error('Error fetching transactions:', error);
      toast.error('Failed to load transactions');
      setTransactions([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value, type, files } = e.target;
    
    if (type === 'file') {
      setFormData({
        ...formData,
        attachments: files
      });
    } else {
      setFormData({
        ...formData,
        [name]: name === 'amount' ? (value === '' ? '' : parseFloat(value)) : value
      });
    }
  };

  // Handle filter changes
  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters({
      ...filters,
      [name]: value
    });
  };

  // Apply filters
  const applyFilters = (e) => {
    e.preventDefault();
    fetchTransactions(filters);
  };

  // Reset filters
  const resetFilters = () => {
    setFilters({
      startDate: '',
      endDate: '',
      type: '',
      category: '',
      account: '',
      minAmount: '',
      maxAmount: ''
    });
    fetchTransactions();
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.description.trim()) errors.description = 'Description is required';
    if (!formData.amount || formData.amount <= 0) errors.amount = 'Amount must be greater than 0';
    if (!formData.account) errors.account = 'Account is required';
    if (formData.type === 'Transfer' && !formData.toAccount) {
      errors.toAccount = 'Destination account is required for transfers';
    }
    if (formData.type === 'Transfer' && formData.account === formData.toAccount) {
      errors.toAccount = 'Source and destination accounts must be different';
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Open modal for adding a new transaction
  const handleAddClick = () => {
    setFormData({
      date: new Date().toISOString().split('T')[0],
      description: '',
      amount: '',
      type: 'Expense',
      category: 'Other',
      account: accounts.length > 0 ? accounts[0]._id : '',
      toAccount: '',
      paymentMethod: 'Cash',
      reference: '',
      notes: '',
      attachments: []
    });
    setModalType('add');
    setShowModal(true);
  };

  // Open modal for editing a transaction
  const handleEditClick = (transaction) => {
    setFormData({
      date: new Date(transaction.date).toISOString().split('T')[0],
      description: transaction.description,
      amount: transaction.amount,
      type: transaction.type,
      category: transaction.category,
      account: transaction.account._id,
      toAccount: transaction.toAccount?._id || '',
      paymentMethod: transaction.paymentMethod,
      reference: transaction.reference || '',
      notes: transaction.notes || '',
      attachments: []
    });
    setSelectedTransaction(transaction);
    setModalType('edit');
    setShowModal(true);
  };

  // Handle delete click
  const handleDeleteClick = (id) => {
    setDeleteId(id);
    setShowDeleteConfirm(true);
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    try {
      const formDataToSend = new FormData();
      
      // Append form fields
      Object.entries(formData).forEach(([key, value]) => {
        if (key !== 'attachments') {
          formDataToSend.append(key, value);
        }
      });
      
      // Append files if any
      if (formData.attachments.length > 0) {
        for (let i = 0; i < formData.attachments.length; i++) {
          formDataToSend.append('attachments', formData.attachments[i]);
        }
      }
      
      if (modalType === 'add') {
        // Create new transaction
        await axios.post(`${API_URL}/admin/transactions`, formDataToSend, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`
          }
        });
        toast.success('Transaction added successfully');
      } else if (modalType === 'edit') {
        // Update existing transaction
        await axios.put(`${API_URL}/admin/transactions/${selectedTransaction._id}`, formDataToSend, {
          headers: {
            'Content-Type': 'multipart/form-data',
            Authorization: `Bearer ${token}`
          }
        });
        toast.success('Transaction updated successfully');
      }
      
      // Close modal and refresh transactions
      setShowModal(false);
      fetchTransactions(filters);
    } catch (error) {
      console.error('Error submitting transaction:', error);
      toast.error(error.response?.data?.message || 'Error saving transaction');
    }
  };

  // Handle transaction deletion
  const handleDeleteConfirm = async () => {
    try {
      await axios.delete(`${API_URL}/admin/transactions/${deleteId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      toast.success('Transaction deleted successfully');
      fetchTransactions(filters);
    } catch (error) {
      console.error('Error deleting transaction:', error);
      toast.error(error.response?.data?.message || 'Failed to delete transaction');
    } finally {
      setShowDeleteConfirm(false);
      setDeleteId(null);
    }
  };

  // Get badge color for transaction type
  const getTypeBadge = (type) => {
    switch (type) {
      case 'Income': return 'success';
      case 'Expense': return 'danger';
      case 'Transfer': return 'info';
      default: return 'secondary';
    }
  };

  return (
    <div className="container-fluid px-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 text-gray-800">Transactions</h1>
        <div className="d-flex gap-2">
          <Button 
            variant="outline-primary" 
            onClick={() => setShowFilters(!showFilters)}
          >
            <FaFilter className="me-2" /> 
            {showFilters ? 'Hide Filters' : 'Show Filters'}
          </Button>
          <Button variant="primary" onClick={handleAddClick}>
            <FaPlus className="me-2" /> Add Transaction
          </Button>
        </div>
      </div>

      {/* Filters */}
      {showFilters && (
        <Card className="shadow mb-4">
          <Card.Header className="py-3">
            <h6 className="m-0 font-weight-bold text-primary">Filter Transactions</h6>
          </Card.Header>
          <Card.Body>
            <Form onSubmit={applyFilters}>
              <Row className="mb-3">
                <Col md={3}>
                  <Form.Group controlId="startDate">
                    <Form.Label>Start Date</Form.Label>
                    <Form.Control
                      type="date"
                      name="startDate"
                      value={filters.startDate}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="endDate">
                    <Form.Label>End Date</Form.Label>
                    <Form.Control
                      type="date"
                      name="endDate"
                      value={filters.endDate}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="type">
                    <Form.Label>Type</Form.Label>
                    <Form.Select
                      name="type"
                      value={filters.type}
                      onChange={handleFilterChange}
                    >
                      <option value="">All Types</option>
                      {transactionTypes.map((type) => (
                        <option key={type} value={type}>{type}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={3}>
                  <Form.Group controlId="category">
                    <Form.Label>Category</Form.Label>
                    <Form.Select
                      name="category"
                      value={filters.category}
                      onChange={handleFilterChange}
                    >
                      <option value="">All Categories</option>
                      {categories.map((category) => (
                        <option key={category} value={category}>{category}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              </Row>
              <Row className="mb-3">
                <Col md={4}>
                  <Form.Group controlId="account">
                    <Form.Label>Account</Form.Label>
                    <Form.Select
                      name="account"
                      value={filters.account}
                      onChange={handleFilterChange}
                    >
                      <option value="">All Accounts</option>
                      {accounts.map((account) => (
                        <option key={account._id} value={account._id}>{account.name}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="minAmount">
                    <Form.Label>Min Amount</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.01"
                      name="minAmount"
                      value={filters.minAmount}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
                <Col md={4}>
                  <Form.Group controlId="maxAmount">
                    <Form.Label>Max Amount</Form.Label>
                    <Form.Control
                      type="number"
                      step="0.01"
                      name="maxAmount"
                      value={filters.maxAmount}
                      onChange={handleFilterChange}
                    />
                  </Form.Group>
                </Col>
              </Row>
              <div className="d-flex justify-content-end">
                <Button variant="secondary" onClick={resetFilters} className="me-2">
                  Reset
                </Button>
                <Button variant="primary" type="submit">
                  <FaSearch className="me-2" /> Apply Filters
                </Button>
              </div>
            </Form>
          </Card.Body>
        </Card>
      )}

      <Card className="shadow mb-4">
        <Card.Header className="py-3 d-flex justify-content-between align-items-center">
          <h6 className="m-0 font-weight-bold text-primary">All Transactions</h6>
        </Card.Header>
        <Card.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" role="status">
                <span className="visually-hidden">Loading...</span>
              </Spinner>
            </div>
          ) : transactions.length === 0 ? (
            <Alert variant="info">
              No transactions found. Adjust your filters or add a new transaction.
            </Alert>
          ) : (
            <div className="table-responsive">
              <Table hover className="table-striped">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th>Category</th>
                    <th>Account</th>
                    <th>Amount</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((transaction) => (
                    <tr key={transaction._id}>
                      <td>{formatDate(transaction.date)}</td>
                      <td>{transaction.description}</td>
                      <td>
                        <Badge bg={getTypeBadge(transaction.type)} className="py-1 px-2">
                          {transaction.type}
                        </Badge>
                      </td>
                      <td>{transaction.category}</td>
                      <td>
                        {transaction.account.name}
                        {transaction.toAccount && 
                          <span> → {transaction.toAccount.name}</span>
                        }
                      </td>
                      <td className={`fw-bold ${transaction.type === 'Expense' ? 'text-danger' : transaction.type === 'Income' ? 'text-success' : ''}`}>
                        {formatCurrency(transaction.amount)}
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button 
                            variant="outline-primary" 
                            size="sm"
                            onClick={() => handleEditClick(transaction)}
                            title="Edit Transaction"
                          >
                            <FaEdit />
                          </Button>
                          <Button 
                            variant="outline-danger" 
                            size="sm"
                            onClick={() => handleDeleteClick(transaction._id)}
                            title="Delete Transaction"
                          >
                            <FaTrash />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </div>
          )}
        </Card.Body>
      </Card>

      {/* Add/Edit Transaction Modal */}
      <Modal 
        show={showModal} 
        onHide={() => setShowModal(false)} 
        backdrop="static"
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>
            {modalType === 'add' ? 'Add New Transaction' : 'Edit Transaction'}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit} encType="multipart/form-data">
          <Modal.Body>
            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="date">
                  <Form.Label>Date</Form.Label>
                  <Form.Control
                    type="date"
                    name="date"
                    value={formData.date}
                    onChange={handleInputChange}
                    required
                  />
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="type">
                  <Form.Label>Transaction Type</Form.Label>
                  <Form.Select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    required
                  >
                    {transactionTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3" controlId="description">
              <Form.Label>Description</Form.Label>
              <Form.Control
                type="text"
                name="description"
                value={formData.description}
                onChange={handleInputChange}
                isInvalid={!!formErrors.description}
                required
              />
              <Form.Control.Feedback type="invalid">
                {formErrors.description}
              </Form.Control.Feedback>
            </Form.Group>
            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="amount">
                  <Form.Label>Amount</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="amount"
                    value={formData.amount}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.amount}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.amount}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group controlId="category">
                  <Form.Label>Category</Form.Label>
                  <Form.Select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>{category}</option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            <Row className="mb-3">
              <Col md={6}>
                <Form.Group controlId="account">
                  <Form.Label>
                    {formData.type === 'Transfer' ? 'From Account' : 'Account'}
                  </Form.Label>
                  <Form.Select
                    name="account"
                    value={formData.account}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.account}
                    required
                  >
                    <option value="">Select Account</option>
                    {accounts.map((account) => (
                      <option key={account._id} value={account._id}>{account.name}</option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {formErrors.account}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              {formData.type === 'Transfer' && (
                <Col md={6}>
                  <Form.Group controlId="toAccount">
                    <Form.Label>To Account</Form.Label>
                    <Form.Select
                      name="toAccount"
                      value={formData.toAccount}
                      onChange={handleInputChange}
                      isInvalid={!!formErrors.toAccount}
                      required
                    >
                      <option value="">Select Destination Account</option>
                      {accounts
                        .filter(account => account._id !== formData.account)
                        .map((account) => (
                          <option key={account._id} value={account._id}>{account.name}</option>
                        ))
                      }
                    </Form.Select>
                    <Form.Control.Feedback type="invalid">
                      {formErrors.toAccount}
                    </Form.Control.Feedback>
                  </Form.Group>
                </Col>
              )}
              {formData.type !== 'Transfer' && (
                <Col md={6}>
                  <Form.Group controlId="paymentMethod">
                    <Form.Label>Payment Method</Form.Label>
                    <Form.Select
                      name="paymentMethod"
                      value={formData.paymentMethod}
                      onChange={handleInputChange}
                    >
                      {paymentMethods.map((method) => (
                        <option key={method} value={method}>{method}</option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
              )}
            </Row>
            <Row className="mb-3">
              <Col md={12}>
                <Form.Group controlId="reference">
                  <Form.Label>Reference (Optional)</Form.Label>
                  <Form.Control
                    type="text"
                    name="reference"
                    value={formData.reference}
                    onChange={handleInputChange}
                    placeholder="Invoice #, Receipt #, etc."
                  />
                </Form.Group>
              </Col>
            </Row>
            <Form.Group className="mb-3" controlId="notes">
              <Form.Label>Notes (Optional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="notes"
                value={formData.notes}
                onChange={handleInputChange}
              />
            </Form.Group>
            <Form.Group controlId="attachments" className="mb-3">
              <Form.Label>Attachments (Optional)</Form.Label>
              <Form.Control
                type="file"
                name="attachments"
                onChange={handleInputChange}
                multiple
              />
              <Form.Text className="text-muted">
                You can attach multiple files (receipts, invoices, etc.). Max 5MB per file.
              </Form.Text>
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              {modalType === 'add' ? 'Create Transaction' : 'Update Transaction'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal show={showDeleteConfirm} onHide={() => setShowDeleteConfirm(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Confirm Delete</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Are you sure you want to delete this transaction? This action will update account balances and cannot be undone.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowDeleteConfirm(false)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={handleDeleteConfirm}>
            Delete
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default Transactions; 