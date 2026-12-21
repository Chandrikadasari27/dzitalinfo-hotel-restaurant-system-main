const API_BASE_URL = 'https://dzitalinfo-products.com/dzitalinfo-hotel-rooms-bookings/dzitalinfo-hotel-rooms-bookings-api/api';

export const callApi = async (action, data = {}) => {
  const targetUrl = `${API_BASE_URL}?action=${encodeURIComponent(action)}`;

  try {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ action, ...data }),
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
