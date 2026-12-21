//const API_BASE_URL = 'http://localhost/dzitalinfo-hotel-rooms-bookings-api/api';

const API_BASE_URL = 'https://dzitalinfo-products.com/dzitalinfo-hotel-restaurant-system/dzitalinfo-hotel-restaurant-system-api/api';

export const callApi = async (action, data = {}) => {
  const targetUrl = `${API_BASE_URL}?module=hotel&action=${encodeURIComponent(action)}`;

  // Retrieve user session to auto-inject client_code (database name)
  let clientCode = '';
  try {
    const savedUser = localStorage.getItem('hotel_user');
    if (savedUser) {
      const parsedUser = JSON.parse(savedUser);
      clientCode = parsedUser.client_code || '';
    }
  } catch (e) {
    console.error("Error reading hotel_user from localStorage", e);
  }

  // Combine action, client_code, and user payload data
  const payload = {
    action,
    client_code: clientCode,
    ...data,
  };

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const result = await response.json();

    if (!response.ok) {
      return {
        error: result.error || result.message || `HTTP error ${response.status}`,
        ...result,
      };
    }

    return result;
  } catch (error) {
    console.error("API connection error:", error);

    return {
      error: "Failed to connect to the API. Check Apache and the API URL.",
    };
  }
};