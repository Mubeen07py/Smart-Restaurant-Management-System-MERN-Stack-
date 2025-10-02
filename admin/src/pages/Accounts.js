import React, { useState, useEffect, useContext } from 'react';
import { Card, Button, Table, Form, Row, Col, Badge, Modal, Spinner, Alert } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { FaPlus, FaEdit, FaTrash, FaMoneyBillWave, FaExchangeAlt } from 'react-icons/fa';
import { formatCurrency } from '../utils/format';
import { fetchAccounts, createAccount, updateAccount, deleteAccount, adjustAccountBalance } from '../utils/api';
import { AuthContext } from '../context/AuthContext';

const Accounts = () => {
  // Auth context for token
  const { token } = useContext(AuthContext);
  
  // State
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // 'add', 'edit', or 'adjust'
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [formErrors, setFormErrors] = useState({});
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    accountNumber: '',
    type: 'Cash',
    balance: 0,
    description: '',
    isActive: true
  });
  const [adjustmentData, setAdjustmentData] = useState({
    newBalance: 0,
    reason: ''
  });

  // Account types
  const accountTypes = [
    'Cash', 'Bank', 'Credit Card', 'Savings', 'Expense', 'Income', 'Other'
  ];

  // Fetch accounts on component mount
  useEffect(() => {
    fetchAccountData();
  }, []);

  // Fetch accounts from API
  const fetchAccountData = async () => {
    try {
      setLoading(true);
      const data = await fetchAccounts();
      
      // Ensure accounts is always an array
      if (Array.isArray(data)) {
        setAccounts(data);
      } else if (data && typeof data === 'object' && Array.isArray(data.accounts)) {
        // Handle case where API returns { accounts: [...] }
        setAccounts(data.accounts);
      } else {
        console.error('Expected array of accounts but received:', data);
        setAccounts([]);
      }
    } catch (error) {
      console.error('Error fetching accounts:', error);
      toast.error('Failed to load accounts');
      setAccounts([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: name === 'balance' ? parseFloat(value) || 0 : value
    });
  };

  // Handle adjustment input changes
  const handleAdjustmentChange = (e) => {
    const { name, value } = e.target;
    setAdjustmentData({
      ...adjustmentData,
      [name]: name === 'newBalance' ? parseFloat(value) || 0 : value
    });
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Account name is required';
    if (!formData.accountNumber.trim()) errors.accountNumber = 'Account number is required';
    if (formData.type === '') errors.type = 'Account type is required';
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Open modal for adding a new account
  const handleAddClick = () => {
    setFormData({
      name: '',
      accountNumber: '',
      type: 'Cash',
      balance: 0,
      description: '',
      isActive: true
    });
    setModalType('add');
    setShowModal(true);
  };

  // Open modal for editing an account
  const handleEditClick = (account) => {
    setFormData({
      name: account.name,
      accountNumber: account.accountNumber,
      type: account.type,
      balance: account.balance,
      description: account.description || ''
    });
    setSelectedAccount(account);
    setModalType('edit');
    setShowModal(true);
  };

  // Open modal for adjusting balance
  const handleAdjustClick = (account) => {
    setSelectedAccount(account);
    setAdjustmentData({
      newBalance: account.balance,
      reason: ''
    });
    setModalType('adjust');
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
      // Ensure proper data formatting before submitting
      const formattedData = {
        ...formData,
        name: formData.name.trim(),
        accountNumber: formData.accountNumber.trim(),
        balance: parseFloat(formData.balance) || 0,
        description: formData.description.trim(),
      };
      
      console.log('Submitting account data:', formattedData);
      
      if (modalType === 'add') {
        // Create new account
        await createAccount(formattedData);
        toast.success('Account created successfully');
      } else if (modalType === 'edit') {
        // Update existing account
        await updateAccount(selectedAccount._id, formattedData);
        toast.success('Account updated successfully');
      } else if (modalType === 'adjust') {
        // Ensure proper adjustment data formatting
        const formattedAdjustment = {
          newBalance: parseFloat(adjustmentData.newBalance) || 0,
          reason: adjustmentData.reason.trim()
        };
        
        await adjustAccountBalance(selectedAccount._id, formattedAdjustment);
        toast.success('Balance adjusted successfully');
      }
      
      // Close modal and refresh accounts
      setShowModal(false);
      fetchAccountData();
    } catch (error) {
      console.error('Error submitting form:', error);
      
      // Extract more detailed error message if possible
      let errorMessage = 'An error occurred';
      if (error.message) {
        errorMessage = error.message;
      } else if (error.response && error.response.data && error.response.data.message) {
        errorMessage = error.response.data.message;
      }
      
      toast.error(errorMessage);
    }
  };

  // Handle account deletion
  const handleDeleteConfirm = async () => {
    try {
      await deleteAccount(deleteId);
      toast.success('Account deleted successfully');
      fetchAccountData();
    } catch (error) {
      console.error('Error deleting account:', error);
      toast.error(error.message || 'Failed to delete account');
    } finally {
      setShowDeleteConfirm(false);
      setDeleteId(null);
    }
  };

  // Get badge color for account type
  const getAccountTypeBadge = (type) => {
    switch (type) {
      case 'Cash': return 'success';
      case 'Bank': return 'primary';
      case 'Credit Card': return 'danger';
      case 'Savings': return 'info';
      case 'Expense': return 'warning';
      case 'Income': return 'secondary';
      default: return 'light';
    }
  };

  return (
    <div className="container-fluid px-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 text-gray-800">Accounts Management</h1>
        <Button variant="primary" onClick={handleAddClick}>
          <FaPlus className="me-2" /> Add Account
        </Button>
      </div>

      <Card className="shadow mb-4">
        <Card.Header className="py-3 d-flex justify-content-between align-items-center">
          <h6 className="m-0 font-weight-bold text-primary">All Accounts</h6>
        </Card.Header>
        <Card.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" role="status">
                <span className="visually-hidden">Loading...</span>
              </Spinner>
            </div>
          ) : accounts.length === 0 ? (
            <Alert variant="info">
              No accounts found. Click the "Add Account" button to create one.
            </Alert>
          ) : (
            <div className="table-responsive">
              <Table hover className="table-striped">
                <thead>
                  <tr>
                    <th>Account Name</th>
                    <th>Account Number</th>
                    <th>Type</th>
                    <th>Balance</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((account) => (
                    <tr key={account._id}>
                      <td>{account.name}</td>
                      <td>{account.accountNumber}</td>
                      <td>
                        <Badge bg={getAccountTypeBadge(account.type)} className="py-1 px-2">
                          {account.type}
                        </Badge>
                      </td>
                      <td className="fw-bold">{formatCurrency(account.balance)}</td>
                      <td>
                        <Badge bg={account.isActive ? 'success' : 'danger'} className="py-1 px-2">
                          {account.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button 
                            variant="outline-primary" 
                            size="sm"
                            onClick={() => handleEditClick(account)}
                            title="Edit Account"
                          >
                            <FaEdit />
                          </Button>
                          <Button 
                            variant="outline-success" 
                            size="sm"
                            onClick={() => handleAdjustClick(account)}
                            title="Adjust Balance"
                          >
                            <FaMoneyBillWave />
                          </Button>
                          <Button 
                            variant="outline-danger" 
                            size="sm"
                            onClick={() => handleDeleteClick(account._id)}
                            title="Delete Account"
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

      {/* Add/Edit Account Modal */}
      <Modal show={showModal && (modalType === 'add' || modalType === 'edit')} onHide={() => setShowModal(false)} backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>{modalType === 'add' ? 'Add New Account' : 'Edit Account'}</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            <Row className="mb-3">
              <Col>
                <Form.Group controlId="name">
                  <Form.Label>Account Name</Form.Label>
                  <Form.Control
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.name}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.name}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col>
                <Form.Group controlId="accountNumber">
                  <Form.Label>Account Number <span className="text-danger">*</span></Form.Label>
                  <Form.Control
                    type="text"
                    name="accountNumber"
                    value={formData.accountNumber}
                    onChange={handleInputChange}
                    placeholder="Enter account number"
                    isInvalid={!!formErrors.accountNumber}
                    required
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.accountNumber}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
            <Row className="mb-3">
              <Col>
                <Form.Group controlId="type">
                  <Form.Label>Account Type</Form.Label>
                  <Form.Select
                    name="type"
                    value={formData.type}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.type}
                    required
                  >
                    {accountTypes.map((type) => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </Form.Select>
                  <Form.Control.Feedback type="invalid">
                    {formErrors.type}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
              <Col>
                <Form.Group controlId="balance">
                  <Form.Label>Initial Balance</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="balance"
                    value={formData.balance}
                    onChange={handleInputChange}
                    isInvalid={!!formErrors.balance}
                    disabled={modalType === 'edit'}
                  />
                  <Form.Control.Feedback type="invalid">
                    {formErrors.balance}
                  </Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>
            <Form.Group controlId="description" className="mb-3">
              <Form.Label>Description (Optional)</Form.Label>
              <Form.Control
                as="textarea"
                rows={3}
                name="description"
                value={formData.description}
                onChange={handleInputChange}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit">
              {modalType === 'add' ? 'Create Account' : 'Update Account'}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Adjust Balance Modal */}
      <Modal show={showModal && modalType === 'adjust'} onHide={() => setShowModal(false)} backdrop="static">
        <Modal.Header closeButton>
          <Modal.Title>Adjust Account Balance</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            {selectedAccount && (
              <>
                <div className="mb-3">
                  <h6>Account: {selectedAccount.name}</h6>
                  <p className="mb-1">Current Balance: {formatCurrency(selectedAccount.balance)}</p>
                </div>
                <Form.Group controlId="newBalance" className="mb-3">
                  <Form.Label>New Balance</Form.Label>
                  <Form.Control
                    type="number"
                    step="0.01"
                    name="newBalance"
                    value={adjustmentData.newBalance}
                    onChange={handleAdjustmentChange}
                    required
                  />
                </Form.Group>
                <Form.Group controlId="reason">
                  <Form.Label>Reason for Adjustment</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="reason"
                    value={adjustmentData.reason}
                    onChange={handleAdjustmentChange}
                    placeholder="Explain why you're adjusting the balance"
                    required
                  />
                </Form.Group>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
            <Button variant="primary" type="submit">
              Adjust Balance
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
          Are you sure you want to delete this account? This action cannot be undone if the account has no transactions.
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

export default Accounts; 