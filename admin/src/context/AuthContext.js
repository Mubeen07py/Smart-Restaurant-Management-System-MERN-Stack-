import React, { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

// Custom hook to use the auth context
export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('adminToken'));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Load user from token if it exists
    const loadUser = async () => {
      if (token) {
        try {
          // Set the default headers for all requests
          axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          
          const res = await axios.get('/api/auth/user');
          setUser(res.data);
        } catch (err) {
          console.error('Authentication error:', err.response?.data || err.message);
          localStorage.removeItem('adminToken');
          setToken(null);
          setUser(null);
          setError('Authentication failed. Please login again.');
        }
      }
      setLoading(false);
    };

    loadUser();
  }, [token]);

  // Login user
  const login = async (email, password) => {
    try {
      setError(null);
      const res = await axios.post('/api/auth/login', { email, password });
      
      // Store token and set user
      localStorage.setItem('adminToken', res.data.token);
      setToken(res.data.token);
      setUser(res.data.user);
      
      // Set default header for future requests
      axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      
      return res.data;
    } catch (err) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
      throw err;
    }
  };

  // Logout user
  const logout = () => {
    localStorage.removeItem('adminToken');
    setToken(null);
    setUser(null);
    
    // Remove auth header
    delete axios.defaults.headers.common['Authorization'];
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        error,
        login,
        logout,
        setError
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}; 