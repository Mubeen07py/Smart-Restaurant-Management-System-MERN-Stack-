import React, { useState, useEffect, useContext } from 'react';
import { Card, Button, Table, Form, Row, Col, Badge, Modal, Spinner, Alert, Tabs, Tab } from 'react-bootstrap';
import { toast } from 'react-toastify';
import { FaPlus, FaFilePdf, FaDownload, FaTrash, FaChartBar, FaFileAlt } from 'react-icons/fa';
import { formatCurrency, formatDate } from '../utils/format';
import * as apiService from '../utils/api';
import { AuthContext } from '../context/AuthContext';
import axios from 'axios';

// Get the API URL from the environment variable or use default
const API_URL = process.env.REACT_APP_API_URL || '/api';

const Reports = () => {
  // Auth context for token
  const { token } = useContext(AuthContext);
  
  // State
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    type: 'Income Statement',
    startDate: '',
    endDate: '',
    notes: ''
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Report types
  const reportTypes = [
    'Income Statement', 
    'Balance Sheet', 
    'Cash Flow', 
    'Sales', 
    'Expense', 
    'Custom'
  ];

  // Fetch reports on component mount
  useEffect(() => {
    fetchReports();
  }, []);

  // Fetch financial reports from API
  const fetchReports = async () => {
    try {
      setLoading(true);
      const response = await axios.get(`${API_URL}/admin/finance-reports`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      
      // Ensure reports is always an array
      if (Array.isArray(response.data)) {
        setReports(response.data);
      } else if (response.data && typeof response.data === 'object' && Array.isArray(response.data.reports)) {
        // Handle case where API returns { reports: [...] }
        setReports(response.data.reports);
      } else {
        console.error('Expected array of reports but received:', response.data);
        setReports([]);
      }
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast.error('Failed to load financial reports');
      setReports([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData({
      ...formData,
      [name]: value
    });
  };

  // Validate form
  const validateForm = () => {
    const errors = {};
    if (!formData.title.trim()) errors.title = 'Report title is required';
    if (!formData.type) errors.type = 'Report type is required';
    if (!formData.startDate) errors.startDate = 'Start date is required';
    if (!formData.endDate) errors.endDate = 'End date is required';
    
    // Validate end date is after start date
    if (formData.startDate && formData.endDate) {
      const startDate = new Date(formData.startDate);
      const endDate = new Date(formData.endDate);
      if (endDate < startDate) {
        errors.endDate = 'End date must be after start date';
      }
    }
    
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Open modal for generating a new report
  const handleGenerateClick = () => {
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    
    setFormData({
      title: `${reportTypes[0]} - ${today.toLocaleDateString()}`,
      type: reportTypes[0],
      startDate: firstDayOfMonth.toISOString().split('T')[0],
      endDate: today.toISOString().split('T')[0],
      notes: ''
    });
    
    setShowModal(true);
  };

  // Handle delete click
  const handleDeleteClick = (id) => {
    setDeleteId(id);
    setShowDeleteConfirm(true);
  };

  // Handle form submission to generate report
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) return;
    
    try {
      setGenerating(true);
      
      await axios.post(`${API_URL}/admin/finance-reports/generate`, formData, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        }
      });
      
      toast.success('Financial report generated successfully');
      
      // Close modal and refresh reports
      setShowModal(false);
      fetchReports();
    } catch (error) {
      console.error('Error generating report:', error);
      toast.error(error.response?.data?.message || 'Error generating report');
    } finally {
      setGenerating(false);
    }
  };

  // Handle report deletion
  const handleDeleteConfirm = async () => {
    try {
      await axios.delete(`${API_URL}/admin/finance-reports/${deleteId}`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      toast.success('Report deleted successfully');
      fetchReports();
    } catch (error) {
      console.error('Error deleting report:', error);
      toast.error(error.response?.data?.message || 'Failed to delete report');
    } finally {
      setShowDeleteConfirm(false);
      setDeleteId(null);
    }
  };

  // Handle report download
  const handleDownload = async (reportId) => {
    try {
      // Create the URL for downloading the report
      const downloadUrl = `${API_URL}/admin/finance-reports/${reportId}/download`;
      
      // Get token for authorization
      const token = localStorage.getItem('adminToken');
      
      // Using axios to get the file as a blob
      const response = await axios.get(downloadUrl, {
        headers: {
          'Authorization': `Bearer ${token}`
        },
        responseType: 'blob' // Important: This tells axios to handle the response as binary data
      });
      
      // Create a Blob from the PDF data
      const blob = new Blob([response.data], { type: 'application/pdf' });
      
      // Create a filename with the report ID
      const filename = `financial-report-${reportId}.pdf`;
      
      // Create an object URL from the Blob
      const url = window.URL.createObjectURL(blob);
      
      // Create a link element
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      link.style.display = 'none';
      
      // Add to the DOM, click it, and then remove it
      document.body.appendChild(link);
      link.click();
      
      // Clean up by removing the link and revoking the blob URL
      setTimeout(() => {
        document.body.removeChild(link);
        window.URL.revokeObjectURL(url);
      }, 100);
      
      toast.success('Report downloaded successfully');
    } catch (error) {
      console.error('Error downloading report:', error);
      toast.error('Failed to download report');
    }
  };

  // Get badge color for report type
  const getReportTypeBadge = (type) => {
    switch (type) {
      case 'Income Statement': return 'primary';
      case 'Balance Sheet': return 'info';
      case 'Cash Flow': return 'success';
      case 'Sales': return 'warning';
      case 'Expense': return 'danger';
      default: return 'secondary';
    }
  };

  // Get badge color for report status
  const getStatusBadge = (status) => {
    switch (status) {
      case 'Draft': return 'warning';
      case 'Final': return 'success';
      case 'Archived': return 'secondary';
      default: return 'info';
    }
  };

  return (
    <div className="container-fluid px-4">
      <div className="d-flex justify-content-between align-items-center mb-4">
        <h1 className="h3 mb-0 text-gray-800">Financial Reports</h1>
        <Button variant="primary" onClick={handleGenerateClick}>
          <FaPlus className="me-2" /> Generate New Report
        </Button>
      </div>

      <Card className="shadow mb-4">
        <Card.Header className="py-3 d-flex justify-content-between align-items-center">
          <h6 className="m-0 font-weight-bold text-primary">All Reports</h6>
        </Card.Header>
        <Card.Body>
          {loading ? (
            <div className="text-center py-4">
              <Spinner animation="border" role="status">
                <span className="visually-hidden">Loading...</span>
              </Spinner>
            </div>
          ) : reports.length === 0 ? (
            <Alert variant="info">
              No financial reports found. Click the "Generate New Report" button to create one.
            </Alert>
          ) : (
            <div className="table-responsive">
              <Table hover className="table-striped">
                <thead>
                  <tr>
                    <th>Report ID</th>
                    <th>Title</th>
                    <th>Type</th>
                    <th>Period</th>
                    <th>Status</th>
                    <th>Generated</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report._id}>
                      <td>{report.reportId}</td>
                      <td>{report.title}</td>
                      <td>
                        <Badge bg={getReportTypeBadge(report.type)} className="py-1 px-2">
                          {report.type}
                        </Badge>
                      </td>
                      <td>
                        {formatDate(report.period.startDate)} - {formatDate(report.period.endDate)}
                      </td>
                      <td>
                        <Badge bg={getStatusBadge(report.status)} className="py-1 px-2">
                          {report.status}
                        </Badge>
                      </td>
                      <td>
                        {new Date(report.createdAt).toLocaleDateString()}<br />
                        <small className="text-muted">
                          By: {report.generatedBy?.name || 'System'}
                        </small>
                      </td>
                      <td>
                        <div className="d-flex gap-2">
                          <Button 
                            variant="outline-primary" 
                            size="sm"
                            onClick={() => handleDownload(report._id)}
                            title="Download Report"
                            disabled={!report.generatedFilePath}
                          >
                            <FaDownload />
                          </Button>
                          <Button 
                            variant="outline-danger" 
                            size="sm"
                            onClick={() => handleDeleteClick(report._id)}
                            title="Delete Report"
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

      {/* Generate Report Modal */}
      <Modal 
        show={showModal} 
        onHide={() => setShowModal(false)} 
        backdrop="static"
        size="lg"
      >
        <Modal.Header closeButton>
          <Modal.Title>Generate Financial Report</Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmit}>
          <Modal.Body>
            {generating ? (
              <div className="text-center py-5">
                <Spinner animation="border" role="status" className="mb-3" />
                <p>Generating report... This may take a moment.</p>
              </div>
            ) : (
              <>
                <Row className="mb-3">
                  <Col md={8}>
                    <Form.Group controlId="title">
                      <Form.Label>Report Title</Form.Label>
                      <Form.Control
                        type="text"
                        name="title"
                        value={formData.title}
                        onChange={handleInputChange}
                        isInvalid={!!formErrors.title}
                        required
                      />
                      <Form.Control.Feedback type="invalid">
                        {formErrors.title}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                  <Col md={4}>
                    <Form.Group controlId="type">
                      <Form.Label>Report Type</Form.Label>
                      <Form.Select
                        name="type"
                        value={formData.type}
                        onChange={handleInputChange}
                        isInvalid={!!formErrors.type}
                        required
                      >
                        {reportTypes.map((type) => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </Form.Select>
                      <Form.Control.Feedback type="invalid">
                        {formErrors.type}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                </Row>
                <Row className="mb-3">
                  <Col md={6}>
                    <Form.Group controlId="startDate">
                      <Form.Label>Start Date</Form.Label>
                      <Form.Control
                        type="date"
                        name="startDate"
                        value={formData.startDate}
                        onChange={handleInputChange}
                        isInvalid={!!formErrors.startDate}
                        required
                      />
                      <Form.Control.Feedback type="invalid">
                        {formErrors.startDate}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                  <Col md={6}>
                    <Form.Group controlId="endDate">
                      <Form.Label>End Date</Form.Label>
                      <Form.Control
                        type="date"
                        name="endDate"
                        value={formData.endDate}
                        onChange={handleInputChange}
                        isInvalid={!!formErrors.endDate}
                        required
                      />
                      <Form.Control.Feedback type="invalid">
                        {formErrors.endDate}
                      </Form.Control.Feedback>
                    </Form.Group>
                  </Col>
                </Row>
                <Form.Group controlId="notes" className="mb-3">
                  <Form.Label>Notes (Optional)</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={3}
                    name="notes"
                    value={formData.notes}
                    onChange={handleInputChange}
                    placeholder="Add any additional notes for this report"
                  />
                </Form.Group>

                <div className="alert alert-info">
                  <div className="d-flex align-items-center mb-2">
                    <FaFileAlt className="me-2" />
                    <strong>Report Information</strong>
                  </div>
                  <p className="mb-0 small">
                    This will generate a financial report based on transactions within the specified date range. 
                    The report will be generated as a PDF file that you can download and share. 
                    Depending on the amount of data, report generation may take a few moments.
                  </p>
                </div>
              </>
            )}
          </Modal.Body>
          <Modal.Footer>
            <Button 
              variant="secondary" 
              onClick={() => setShowModal(false)}
              disabled={generating}
            >
              Cancel
            </Button>
            <Button 
              variant="primary" 
              type="submit"
              disabled={generating}
            >
              {generating ? 'Generating...' : 'Generate Report'}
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
          Are you sure you want to delete this report? This action cannot be undone.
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

export default Reports; 