const express = require('express');
const router = express.Router();
const EmailTemplate = require('../../models/EmailTemplate');
const { initializeDefaultTemplates } = require('../../utils/emailService');

// @route   GET /api/admin/email-templates
// @desc    Get all email templates
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const templates = await EmailTemplate.find().sort({ name: 1 });
    res.json(templates);
  } catch (error) {
    console.error('Error fetching email templates:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/email-templates/:name
// @desc    Get email template by name
// @access  Private (Admin)
router.get('/:name', async (req, res) => {
  try {
    const template = await EmailTemplate.findOne({ name: req.params.name });
    
    if (!template) {
      return res.status(404).json({ message: 'Email template not found' });
    }
    
    res.json(template);
  } catch (error) {
    console.error('Error fetching email template:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/email-templates/:name
// @desc    Update email template
// @access  Private (Admin)
router.put('/:name', async (req, res) => {
  try {
    const { subject, body, isHtml } = req.body;
    
    // Validation
    if (!subject || !body) {
      return res.status(400).json({ message: 'Please provide subject and body' });
    }
    
    // Find the template
    const template = await EmailTemplate.findOne({ name: req.params.name });
    if (!template) {
      return res.status(404).json({ message: 'Email template not found' });
    }
    
    // Update fields
    template.subject = subject;
    template.body = body;
    if (isHtml !== undefined) template.isHtml = isHtml;
    template.lastModified = Date.now();
    template.modifiedBy = req.user.username;
    
    await template.save();
    
    res.json(template);
  } catch (error) {
    console.error('Error updating email template:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/email-templates/reset
// @desc    Reset email templates to defaults
// @access  Private (Admin)
router.post('/reset', async (req, res) => {
  try {
    const { templateName } = req.body;
    
    if (templateName) {
      // Reset specific template
      await EmailTemplate.deleteOne({ name: templateName });
      console.log(`Deleted template ${templateName} for reset`);
    } else {
      // Reset all templates
      await EmailTemplate.deleteMany({});
      console.log('Deleted all templates for reset');
    }
    
    // Initialize default templates
    await initializeDefaultTemplates();
    
    res.json({ 
      message: templateName 
        ? `Template "${templateName}" has been reset to default` 
        : 'All email templates have been reset to defaults'
    });
  } catch (error) {
    console.error('Error resetting email templates:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/email-templates/test
// @desc    Test email template rendering
// @access  Private (Admin)
router.post('/test', async (req, res) => {
  try {
    const { name, variables } = req.body;
    
    if (!name) {
      return res.status(400).json({ message: 'Please provide template name' });
    }
    
    // Find the template
    const template = await EmailTemplate.findOne({ name });
    if (!template) {
      return res.status(404).json({ message: 'Email template not found' });
    }
    
    // Replace variables in template
    let processedBody = template.body;
    let processedSubject = template.subject;
    
    if (variables && Object.keys(variables).length > 0) {
      for (const [key, value] of Object.entries(variables)) {
        const regex = new RegExp(`{{${key}}}`, 'g');
        processedBody = processedBody.replace(regex, value);
        processedSubject = processedSubject.replace(regex, value);
      }
    }
    
    res.json({
      name: template.name,
      subject: processedSubject,
      body: processedBody,
      isHtml: template.isHtml
    });
  } catch (error) {
    console.error('Error testing email template:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router; 