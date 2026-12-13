import axios from 'axios';

// Create Axios Instance
const api = axios.create({
  baseURL: '', // Empty base URL is fine because we proxy requests in dev, and serve from same origin in prod
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper to get token from storage securely
export const getSafeToken = () => {
  const keys = ['fitness_token', 'authToken', 'token', 'coachToken', 'clientToken'];
  for (const k of keys) {
    const v = localStorage.getItem(k);
    if (v && v !== 'null') return v;
  }
  return null;
};

// Request Interceptor: Attach JWT Token & Current Language Header
api.interceptors.request.use(
  (config) => {
    const token = getSafeToken();
    // An explicit header (e.g. the onboarding token) wins over the stored session
    if (token && !config.headers['Authorization']) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    const lang = localStorage.getItem('language') || 'en';
    config.headers['Accept-Language'] = lang;
    config.headers['X-Language'] = lang;
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Handle auth expired
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear storage
      const keys = [
        'fitness_token', 'authToken', 'token', 'clientToken', 'coachToken',
        'user', 'userName', 'userEmail', 'userId', 'userRole', 'userType'
      ];
      keys.forEach(k => localStorage.removeItem(k));
      
      // Redirect to login unless already on auth page
      if (!['/auth', '/login', '/onboarding'].some((p) => window.location.pathname.includes(p))) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ============ REST v1 SERVICE MODULES ============

export const authService = {
  login: (email, password) => api.post('/api/v1/auth/login', { email, password }),
  register: (formData) => api.post('/api/v1/auth/register', formData),
  logout: () => api.post('/api/v1/auth/logout'),
  me: () => api.get('/api/v1/auth/me'),
  verifyEmail: (token) => api.get(`/api/v1/auth/verify?token=${encodeURIComponent(token)}`),
};

export const workoutService = {
  getMyWorkout: () => api.get('/api/v1/workouts/my'),
  completeExercise: (exerciseId, payload) => api.post(`/api/v1/workouts/exercises/${exerciseId}/complete`, payload),
  completeWorkout: (payload) => api.post('/api/v1/workouts/complete', payload),
  getWorkoutHistory: () => api.get('/api/v1/workouts/history'),
  getClientWorkouts: (clientId) => api.get(`/api/v1/workouts/client/${clientId}`),
  assignWorkout: (clientId, payload) => api.post(`/api/v1/workouts/client/${clientId}`, payload),
};

export const dietService = {
  getMyDiet: () => api.get('/api/v1/diets/my'),
  getClientDiet: (clientId) => api.get(`/api/v1/diets/client/${clientId}`),
  assignDiet: (clientId, payload) => api.post(`/api/v1/diets/client/${clientId}`, payload),
  replaceMeal: (payload) => api.post('/api/v1/diets/replace', payload),
  replaceSingle: (payload) => api.post('/api/v1/diets/replace-single', payload),
  saveFavorite: (payload) => api.post('/api/v1/diets/favorites', payload),
  getFavorites: () => api.get('/api/v1/diets/favorites'),
  deleteFavorite: (id) => api.delete(`/api/v1/diets/favorites/${id}`),
  getHistory: () => api.get('/api/v1/diets/history'),
  calculateNutrition: (payload) => api.post('/api/v1/diets/calculate', payload),
};

export const videoService = {
  uploadVideo: (formData, onUploadProgress) => api.post('/api/v1/videos/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress
  }),
  getGalleryImages: () => api.get('/api/v1/videos/images'),
};

export const subscriptionService = {
  updateSubscription: (clientId, payload) => api.put(`/api/v1/subscriptions/client/${clientId}`, payload),
};

export const progressService = {
  getWeightHistory: (clientId) => api.get(`/api/v1/progress/weight/${clientId}`),
  logWeight: (payload) => api.post('/api/v1/progress/weight', payload),
  getClientProfile: (clientId) => api.get(`/api/v1/progress/profile/${clientId}`),
  updateClientProfile: (clientId, payload) => api.put(`/api/v1/progress/profile/${clientId}`, payload),
};

export const clientService = {
  getClients: () => api.get('/api/v1/clients'),
  getClient: (clientId) => api.get(`/api/v1/clients/${clientId}`),
  deleteCoachAccount: (payload) => api.delete('/api/v1/clients/deactivate', { data: payload }),
};

export const cmsService = {
  getHomepage: () => api.get('/api/cms/homepage'),
  updateHomepage: (payload) => api.put('/api/cms/homepage', payload),
  getCoachInfo: () => api.get('/api/cms/coach-info'),
  updateCoachInfo: (payload) => api.put('/api/cms/coach-info', payload),
  getSubscriptions: () => api.get('/api/cms/subscriptions'),
  createSubscription: (payload) => api.post('/api/cms/subscriptions', payload),
  updateSubscription: (id, payload) => api.put(`/api/cms/subscriptions/${id}`, payload),
  deleteSubscription: (id) => api.delete(`/api/cms/subscriptions/${id}`),
  addService: (payload) => api.post('/api/cms/services', payload),
  updateService: (id, payload) => api.put(`/api/cms/services/${id}`, payload),
  deleteService: (id) => api.delete(`/api/cms/services/${id}`),
  getTransformations: () => api.get('/api/cms/transformations'),
  createTransformation: (payload) => api.post('/api/cms/transformations', payload),
  updateTransformation: (id, payload) => api.put(`/api/cms/transformations/${id}`, payload),
  deleteTransformation: (id) => api.delete(`/api/cms/transformations/${id}`),
  getTestimonials: () => api.get('/api/cms/testimonials'),
  createTestimonial: (payload) => api.post('/api/cms/testimonials', payload),
  updateTestimonial: (id, payload) => api.put(`/api/cms/testimonials/${id}`, payload),
  deleteTestimonial: (id) => api.delete(`/api/cms/testimonials/${id}`),
  getGallery: (category) => api.get(`/api/cms/gallery${category ? `?category=${category}` : ''}`),
  addGalleryItem: (payload) => api.post('/api/cms/gallery', payload),
  deleteGalleryItem: (id) => api.delete(`/api/cms/gallery/${id}`),
  getSettings: () => api.get('/api/cms/settings'),
  updateSettings: (payload) => api.put('/api/cms/settings', payload),
  uploadFile: (formData) => api.post('/api/cms/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  })
};

export default api;
