// Format date to YYYY-MM-DD
export const formatDate = (date) => {
  const d = new Date(date);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Format currency 
export const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-LK', {
    style: 'currency',
    currency: 'LKR',
    minimumFractionDigits: 2
  }).format(amount);
};

// Format date and time
export const formatDateTime = (date) => {
  const d = new Date(date);
  return d.toLocaleString('en-LK', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

// Generate table options based on capacity
export const generateTableOptions = (capacity, tables) => {
  if (!tables || !Array.isArray(tables)) return [];
  
  return tables
    .filter(table => 
      table.status === 'Available' && table.capacity >= capacity
    )
    .sort((a, b) => a.capacity - b.capacity) // Sort by smallest capacity first
    .map(table => ({
      value: table._id,
      label: `Table ${table.tableNumber} (Seats ${table.capacity})`
    }));
};

// Get status badge class
export const getStatusBadgeClass = (status) => {
  switch (status) {
    case 'Confirmed':
      return 'bg-success';
    case 'Pending':
      return 'bg-warning';
    case 'Cancelled':
      return 'bg-danger';
    case 'Completed':
      return 'bg-info';
    case 'Waitlisted':
      return 'bg-secondary';
    default:
      return 'bg-primary';
  }
};

// Convert object to form data
export const objectToFormData = (obj) => {
  const formData = new FormData();
  
  Object.keys(obj).forEach(key => {
    if (obj[key] !== undefined && obj[key] !== null) {
      if (Array.isArray(obj[key])) {
        obj[key].forEach((item, index) => {
          if (typeof item === 'object') {
            Object.keys(item).forEach(k => {
              formData.append(`${key}[${index}][${k}]`, item[k]);
            });
          } else {
            formData.append(`${key}[${index}]`, item);
          }
        });
      } else if (obj[key] instanceof File) {
        formData.append(key, obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        formData.append(key, JSON.stringify(obj[key]));
      } else {
        formData.append(key, obj[key]);
      }
    }
  });
  
  return formData;
};

// Calculate days difference
export const daysDifference = (date1, date2) => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  const diffTime = Math.abs(d2 - d1);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

// Check if time slot is in the past
export const isTimeSlotPast = (timeSlot, date) => {
  const currentTime = new Date();
  const selectedDate = new Date(date);
  
  if (selectedDate.toDateString() !== currentTime.toDateString()) {
    return selectedDate < currentTime;
  }
  
  // Parse the time slot
  const timeSlotStart = timeSlot.split(' - ')[0].split(' ').slice(-2).join(' ');
  const [time, period] = timeSlotStart.split(' ');
  let [hours, minutes] = time.split(':').map(Number);
  
  if (period.toLowerCase() === 'pm' && hours !== 12) hours += 12;
  if (period.toLowerCase() === 'am' && hours === 12) hours = 0;
  
  const slotTime = new Date(selectedDate);
  slotTime.setHours(hours, minutes, 0, 0);
  
  return slotTime < currentTime;
}; 