const express = require('express');
const router = express.Router();
const MenuItem = require('../../models/MenuItem');
const Inventory = require('../../models/Inventory');
const upload = require('../../utils/fileUpload');
const path = require('path');
const fs = require('fs');

// @route   GET /api/admin/menu
// @desc    Get all menu items
// @access  Private (Admin)
router.get('/', async (req, res) => {
  try {
    const menuItems = await MenuItem.find()
      .sort({ category: 1, name: 1 })
      .populate('ingredients.inventoryItem', 'itemName unit');
    
    res.json(menuItems);
  } catch (error) {
    console.error('Error fetching menu items:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/menu/:id
// @desc    Get menu item by ID
// @access  Private (Admin)
router.get('/:id', async (req, res) => {
  try {
    const menuItem = await MenuItem.findById(req.params.id)
      .populate('ingredients.inventoryItem', 'itemName unit');
    
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    
    res.json(menuItem);
  } catch (error) {
    console.error('Error fetching menu item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/menu
// @desc    Create a new menu item
// @access  Private (Admin)
router.post('/', async (req, res) => {
  try {
    const { name, description, price, category, imageUrl, ingredients } = req.body;
    
    // Validation
    if (!name || !description || price === undefined || !category) {
      return res.status(400).json({ message: 'Please provide name, description, price, and category' });
    }
    
    if (price < 0) {
      return res.status(400).json({ message: 'Price cannot be negative' });
    }
    
    // Check if menu item with the same name already exists
    const existingItem = await MenuItem.findOne({ name: { $regex: new RegExp(`^${name.trim()}$`, 'i') } });
    if (existingItem) {
      return res.status(400).json({ message: 'A menu item with this name already exists' });
    }
    
    // Validate ingredients if provided
    if (ingredients && ingredients.length > 0) {
      for (const ingredient of ingredients) {
        if (!ingredient.inventoryItem || ingredient.quantity === undefined || ingredient.quantity <= 0) {
          return res.status(400).json({ message: 'Each ingredient must have an inventory item and a valid quantity' });
        }
        
        // Check if inventory item exists
        const inventoryItem = await Inventory.findById(ingredient.inventoryItem);
        if (!inventoryItem) {
          return res.status(400).json({ message: `Inventory item not found: ${ingredient.inventoryItem}` });
        }
      }
    }
    
    // Create new menu item
    const newMenuItem = new MenuItem({
      name: name.trim(),
      description,
      price,
      category,
      imageUrl,
      ingredients: ingredients || [],
      isAvailable: true
    });
    
    await newMenuItem.save();
    
    // Populate the ingredients for the response
    const populatedMenuItem = await MenuItem.findById(newMenuItem._id)
      .populate('ingredients.inventoryItem', 'itemName unit');
    
    res.status(201).json(populatedMenuItem);
  } catch (error) {
    console.error('Error creating menu item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/menu/:id
// @desc    Update a menu item
// @access  Private (Admin)
router.put('/:id', async (req, res) => {
  try {
    const { name, description, price, category, imageUrl, ingredients, isAvailable } = req.body;
    
    // Find the menu item
    const menuItem = await MenuItem.findById(req.params.id);
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    
    // Validation for price if provided
    if (price !== undefined && price < 0) {
      return res.status(400).json({ message: 'Price cannot be negative' });
    }
    
    // If name is changed, check for duplicates
    if (name && name !== menuItem.name) {
      const existingItem = await MenuItem.findOne({
        _id: { $ne: req.params.id },
        name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
      });
      
      if (existingItem) {
        return res.status(400).json({ message: 'A menu item with this name already exists' });
      }
    }
    
    // Validate ingredients if provided
    if (ingredients && ingredients.length > 0) {
      for (const ingredient of ingredients) {
        if (!ingredient.inventoryItem || ingredient.quantity === undefined || ingredient.quantity <= 0) {
          return res.status(400).json({ message: 'Each ingredient must have an inventory item and a valid quantity' });
        }
        
        // Check if inventory item exists
        const inventoryItem = await Inventory.findById(ingredient.inventoryItem);
        if (!inventoryItem) {
          return res.status(400).json({ message: `Inventory item not found: ${ingredient.inventoryItem}` });
        }
      }
    }
    
    // Update fields if provided
    if (name) menuItem.name = name.trim();
    if (description) menuItem.description = description;
    if (price !== undefined) menuItem.price = price;
    if (category) menuItem.category = category;
    if (imageUrl !== undefined) menuItem.imageUrl = imageUrl;
    if (ingredients) menuItem.ingredients = ingredients;
    if (isAvailable !== undefined) menuItem.isAvailable = isAvailable;
    
    await menuItem.save();
    
    // Populate the ingredients for the response
    const populatedMenuItem = await MenuItem.findById(menuItem._id)
      .populate('ingredients.inventoryItem', 'itemName unit');
    
    res.json(populatedMenuItem);
  } catch (error) {
    console.error('Error updating menu item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   DELETE /api/admin/menu/:id
// @desc    Delete a menu item
// @access  Private (Admin)
router.delete('/:id', async (req, res) => {
  try {
    const result = await MenuItem.findByIdAndDelete(req.params.id);
    if (!result) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.json({ message: 'Menu item deleted successfully' });
  } catch (error) {
    console.error('Error deleting menu item:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/menu/:id/availability
// @desc    Toggle menu item availability
// @access  Private (Admin)
router.put('/:id/availability', async (req, res) => {
  try {
    const { isAvailable } = req.body;
    
    if (isAvailable === undefined) {
      return res.status(400).json({ message: 'Please specify availability status' });
    }
    
    const menuItem = await MenuItem.findById(req.params.id);
    if (!menuItem) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    
    menuItem.isAvailable = isAvailable;
    await menuItem.save();
    
    res.json({
      id: menuItem._id,
      name: menuItem.name,
      isAvailable: menuItem.isAvailable
    });
  } catch (error) {
    console.error('Error updating menu item availability:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/menu/category/:category
// @desc    Get menu items by category
// @access  Private (Admin)
router.get('/category/:category', async (req, res) => {
  try {
    const menuItems = await MenuItem.find({ category: req.params.category })
      .sort({ name: 1 })
      .populate('ingredients.inventoryItem', 'itemName unit');
    
    res.json(menuItems);
  } catch (error) {
    console.error('Error fetching menu items by category:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/menu/upload
// @desc    Upload a menu item image
// @access  Private (Admin)
router.post('/upload', upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    // Create URL path for the file
    const filePath = `/uploads/${path.basename(req.file.path)}`;
    
    // Return the URL to the uploaded file
    res.json({ imageUrl: filePath });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ message: 'Server error during file upload' });
  }
});

// @route   DELETE /api/admin/menu/upload
// @desc    Delete a menu item image
// @access  Private (Admin)
router.delete('/upload', (req, res) => {
  try {
    const { filename } = req.body;
    
    if (!filename) {
      return res.status(400).json({ message: 'Filename is required' });
    }
    
    // Extract the basename to prevent path traversal attacks
    const basename = path.basename(filename);
    const filePath = path.join(__dirname, '../../public/uploads', basename);
    
    // Check if file exists
    if (fs.existsSync(filePath)) {
      // Delete the file
      fs.unlinkSync(filePath);
      return res.json({ message: 'File deleted successfully' });
    } else {
      return res.status(404).json({ message: 'File not found' });
    }
  } catch (error) {
    console.error('Error deleting file:', error);
    res.status(500).json({ message: 'Server error while deleting file' });
  }
});

module.exports = router; 